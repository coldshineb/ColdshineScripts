#!/usr/bin/env python3
"""Version-independent FPS & graphics UI unlocker for Android RDR (librdr.so).

Instead of relying on hardcoded file offsets, this script parses the ELF64
structure dynamically:
  1. Maps virtual addresses <-> file offsets via PT_LOAD program headers.
  2. Locates target "DisplayOption_*" strings in .rodata.
  3. Locates rage::UIManager::HidePlatformSpecificOptions() via .dynsym
     (with a fallback that scans .text for references to
     "DisplayOption_FrameRateLimit" if symbols are stripped).
  4. Resolves PLT/direct calls to EnableDynamicUiItem(const char*, bool).
  5. Scans the ARM64 instructions preceding each EnableDynamicUiItem call
     and patches the `w2` (bool enable) setup instruction to `mov w2, #1`.
"""

from __future__ import annotations

import argparse
import shutil
import struct
import sys
from pathlib import Path

HIDE_FUNC_SYM = "_ZN4rage9UIManager27HidePlatformSpecificOptionsEv"
ENABLE_ITEM_SYM = "_ZN4rage9UIManager19EnableDynamicUiItemEPKcb"

TARGET_OPTIONS = (
    "DisplayOption_Resolution",
    "DisplayOption_WindowMode",
    "DisplayOption_FocusPause",
    "DisplayOption_QualityPresetLevel",
    "DisplayOption_FrameRateLimit",
    "DisplayOption_ScreenPercentage",
)

# ARM64: mov w2, #1 (0x52800022 little-endian)
MOV_W2_1 = 0x52800022
MOV_W2_1_BYTES = struct.pack("<I", MOV_W2_1)


def sign_extend(val: int, bits: int) -> int:
    sign_bit = 1 << (bits - 1)
    return (val ^ sign_bit) - sign_bit


def parse_elf64(f) -> dict:
    """Parse ELF64 headers, PT_LOAD segments, sections, symbols, and PLT relocations."""
    f.seek(0)
    ehdr = f.read(64)
    if len(ehdr) < 64 or ehdr[:4] != b"\x7fELF":
        raise ValueError("Not a valid ELF file.")
    if ehdr[4] != 2 or ehdr[5] != 1:
        raise ValueError("Expected 64-bit little-endian ELF.")
    e_machine = struct.unpack_from("<H", ehdr, 18)[0]
    if e_machine != 0xB7:
        raise ValueError(f"Expected AArch64 ELF (0xB7), got 0x{e_machine:x}.")

    e_phoff, e_shoff = struct.unpack_from("<QQ", ehdr, 32)
    e_phentsize, e_phnum, e_shentsize, e_shnum, e_shstrndx = struct.unpack_from("<HHHHH", ehdr, 54)

    f.seek(e_phoff)
    ph_raw = f.read(e_phentsize * e_phnum)
    pt_loads: list[tuple[int, int, int]] = []
    for i in range(e_phnum):
        p_type, p_flags, p_offset, p_vaddr, _, p_filesz, _, _ = struct.unpack_from(
            "<IIQQQQQQ", ph_raw, i * e_phentsize
        )
        if p_type == 1 and p_filesz > 0:
            pt_loads.append((p_vaddr, p_vaddr + p_filesz, p_offset))

    def vaddr_to_off(vaddr: int) -> int | None:
        for start, end, foff in pt_loads:
            if start <= vaddr < end:
                return foff + (vaddr - start)
        return None

    f.seek(e_shoff)
    sh_raw = f.read(e_shentsize * e_shnum)
    raw_shdrs = [
        struct.unpack_from("<IIQQQQIIQQ", sh_raw, i * e_shentsize)
        for i in range(e_shnum)
    ]

    shstr_off = raw_shdrs[e_shstrndx][4]
    shstr_sz = raw_shdrs[e_shstrndx][5]
    f.seek(shstr_off)
    shstrtab = f.read(shstr_sz)

    sections: dict[str, tuple[int, int, int]] = {}
    for sh in raw_shdrs:
        name_off = sh[0]
        end = shstrtab.find(b"\x00", name_off)
        name = shstrtab[name_off:end].decode("utf-8", "replace")
        sections[name] = (sh[3], sh[4], sh[5])  # (sh_addr, sh_offset, sh_size)

    return {
        "pt_loads": pt_loads,
        "vaddr_to_off": vaddr_to_off,
        "sections": sections,
    }


def read_section(f, sections: dict, name: str) -> tuple[int, int, bytes]:
    if name not in sections:
        raise ValueError(f"Missing required ELF section: {name}")
    addr, off, size = sections[name]
    f.seek(off)
    return addr, off, f.read(size)


def find_symbols_and_plt(f, elf: dict) -> tuple[dict[str, tuple[int, int]], set[int]]:
    """Return symbol map {name: (vaddr, size)} and all EnableDynamicUiItem call targets."""
    sections = elf["sections"]
    syms: dict[str, tuple[int, int]] = {}
    got_to_sym: dict[int, str] = {}

    if ".dynsym" in sections and ".dynstr" in sections:
        _, _, dynsym_raw = read_section(f, sections, ".dynsym")
        _, _, dynstr_raw = read_section(f, sections, ".dynstr")

        def get_str(idx: int) -> str:
            end = dynstr_raw.find(b"\x00", idx)
            return dynstr_raw[idx:end].decode("utf-8", "replace")

        def sym_name(sym_idx: int) -> str:
            st_name = struct.unpack_from("<I", dynsym_raw, sym_idx * 24)[0]
            return get_str(st_name)

        for i in range(0, len(dynsym_raw), 24):
            st_name, _, _, _, st_value, st_size = struct.unpack_from("<IBBHQQ", dynsym_raw, i)
            if st_value:
                name = get_str(st_name)
                if name in (HIDE_FUNC_SYM, ENABLE_ITEM_SYM):
                    syms[name] = (st_value, st_size)

        if ".rela.plt" in sections:
            _, _, relaplt_raw = read_section(f, sections, ".rela.plt")
            for o in range(0, len(relaplt_raw), 24):
                r_offset, r_info, _ = struct.unpack_from("<QQq", relaplt_raw, o)
                got_to_sym[r_offset] = sym_name(r_info >> 32)

    enable_targets: set[int] = set()
    if ENABLE_ITEM_SYM in syms:
        enable_targets.add(syms[ENABLE_ITEM_SYM][0])

    if ".plt" in sections and got_to_sym:
        plt_addr, _, plt_raw = read_section(f, sections, ".plt")
        for off in range(0, len(plt_raw) - 8, 4):
            w0, w1 = struct.unpack_from("<II", plt_raw, off)
            # ADRP X16, page; LDR X17, [X16, #imm12]
            if (w0 & 0x9F00001F) == 0x90000010 and (w1 & 0xFFC003FF) == 0xF9400211:
                pc = plt_addr + off
                imm = sign_extend((((w0 >> 5) & 0x7FFFF) << 2) | ((w0 >> 29) & 3), 21)
                page = (pc & ~0xFFF) + (imm << 12)
                imm12 = ((w1 >> 10) & 0xFFF) << 3
                if got_to_sym.get(page + imm12) == ENABLE_ITEM_SYM:
                    enable_targets.add(pc)

    return syms, enable_targets


def locate_rodata_options(f, elf: dict) -> dict[int, str]:
    """Find exact virtual addresses of DisplayOption_* strings in .rodata."""
    ro_addr, _, ro_raw = read_section(f, elf["sections"], ".rodata")
    addr_to_opt: dict[int, str] = {}
    for opt in TARGET_OPTIONS:
        needle = b"\x00" + opt.encode("ascii") + b"\x00"
        pos = ro_raw.find(needle)
        if pos != -1:
            addr_to_opt[ro_addr + pos + 1] = opt
        elif ro_raw.startswith(opt.encode("ascii") + b"\x00"):
            addr_to_opt[ro_addr] = opt
    return addr_to_opt


def decode_adrp(word: int, pc: int) -> tuple[int, int] | None:
    if (word & 0x9F000000) != 0x90000000:
        return None
    rd = word & 0x1F
    imm = sign_extend((((word >> 5) & 0x7FFFF) << 2) | ((word >> 29) & 3), 21)
    return rd, (pc & ~0xFFF) + (imm << 12)


def decode_add_imm(word: int) -> tuple[int, int, int] | None:
    if (word & 0xFF800000) != 0x91000000:
        return None
    rd = word & 0x1F
    rn = (word >> 5) & 0x1F
    imm12 = (word >> 10) & 0xFFF
    shift = 12 if ((word >> 22) & 1) else 0
    return rd, rn, imm12 << shift


def decode_bl(word: int, pc: int) -> int | None:
    if (word & 0xFC000000) != 0x94000000:
        return None
    return pc + (sign_extend(word & 0x3FFFFFF, 26) << 2)


def writes_w2(word: int) -> bool:
    """Detect common ARM64 32-bit instructions whose destination register is W2 (Rd == 2)."""
    if (word & 0x1F) != 2:
        return False
    # Exclude stores/branches/compares that encode Rt/Rn in bits [4:0]
    op_top = (word >> 24) & 0xFF
    if op_top in (0x34, 0x35, 0x36, 0x37, 0xB4, 0xB5, 0xB6, 0xB7):  # CBZ/CBNZ/TBZ/TBNZ
        return False
    if (word & 0x3A000000) == 0x38000000 and ((word >> 22) & 3) == 0:  # STR*
        return False
    # Common data-processing / load instructions targeting W2:
    # MOV W2, WZR / MOVZ W2 / CSEL/CSINC W2 / AND/ORR/EOR W2 / UBFM W2 / LDR W2
    if (word & 0x7F800000) in (0x52800000, 0x12800000, 0x12000000, 0x52000000, 0x53000000):  # MOVZ/MOVN/AND/ORR/UBFM imm
        return True
    if (word & 0x7FE00000) in (0x1A800000, 0x5A800000, 0x0A000000, 0x2A000000, 0x4A000000, 0x6A000000):  # CSEL/CSINC/AND/ORR/EOR/ANDS reg
        return True
    if (word & 0x7F800000) in (0x11000000, 0x51000000):  # ADD/SUB imm
        return True
    if (word & 0xFFC00000) in (0xB9400000, 0x39400000):  # LDR/LDRB unsigned imm
        return True
    return False


def analyze_hide_function(
    code: bytes,
    func_vaddr: int,
    func_file_off: int,
    rodata_opts: dict[int, str],
    enable_targets: set[int],
) -> list[tuple[int, int, str]]:
    """Find (file_offset, orig_word, option_name) patches inside HidePlatformSpecificOptions()."""
    pages: dict[int, int] = {}
    x1_str_vaddr: int | None = None
    last_w2_idx: int | None = None
    patches: list[tuple[int, int, str]] = []

    words = struct.unpack(f"<{len(code) // 4}I", code)
    for idx, word in enumerate(words):
        pc = func_vaddr + idx * 4

        adrp = decode_adrp(word, pc)
        if adrp is not None:
            pages[adrp[0]] = adrp[1]
            continue

        add_i = decode_add_imm(word)
        if add_i is not None:
            rd, rn, imm = add_i
            if rn in pages:
                addr = pages[rn] + imm
                if rd == 1 and addr in rodata_opts:
                    x1_str_vaddr = addr
            continue

        if writes_w2(word):
            last_w2_idx = idx
            continue

        bl_tgt = decode_bl(word, pc)
        if bl_tgt is not None:
            is_enable_call = (bl_tgt in enable_targets) or (not enable_targets and x1_str_vaddr is not None)
            if x1_str_vaddr is not None and is_enable_call:
                opt_name = rodata_opts[x1_str_vaddr]
                if last_w2_idx is None:
                    raise ValueError(
                        f"Found call for {opt_name} at 0x{pc:08x}, "
                        "but could not locate the w2 setup instruction."
                    )
                patch_off = func_file_off + last_w2_idx * 4
                orig_word = words[last_w2_idx]
                patches.append((patch_off, orig_word, opt_name))
            # Reset per-call state after any BL
            x1_str_vaddr = None
            last_w2_idx = None

    return patches


def fallback_locate_hide_func(f, elf: dict, rodata_opts: dict[int, str]) -> tuple[int, int, int]:
    """Locate HidePlatformSpecificOptions() if .dynsym is stripped."""
    fps_vaddrs = {a for a, n in rodata_opts.items() if n == "DisplayOption_FrameRateLimit"}
    res_vaddrs = {a for a, n in rodata_opts.items() if n == "DisplayOption_Resolution"}
    if not fps_vaddrs or not res_vaddrs:
        raise ValueError("Required DisplayOption_* strings not found in .rodata.")

    text_addr, text_off, text_raw = read_section(f, elf["sections"], ".text")
    words = struct.unpack(f"<{len(text_raw) // 4}I", text_raw)
    target_pages = {a & ~0xFFF for a in (fps_vaddrs | res_vaddrs)}

    pages: dict[int, int] = {}
    res_hits: list[int] = []
    fps_hits: list[int] = []

    for idx, word in enumerate(words):
        pc = text_addr + idx * 4
        if (word & 0x9F000000) == 0x90000000:
            rd = word & 0x1F
            imm = sign_extend((((word >> 5) & 0x7FFFF) << 2) | ((word >> 29) & 3), 21)
            page = (pc & ~0xFFF) + (imm << 12)
            if page in target_pages:
                pages[rd] = page
            else:
                pages.pop(rd, None)
        elif (word & 0xFF800000) == 0x91000000:
            rd = word & 0x1F
            rn = (word >> 5) & 0x1F
            if rd == 1 and rn in pages:
                addr = pages[rn] + (((word >> 10) & 0xFFF) << (12 if ((word >> 22) & 1) else 0))
                if addr in res_vaddrs:
                    res_hits.append(idx)
                elif addr in fps_vaddrs:
                    fps_hits.append(idx)

    for r_idx in res_hits:
        for f_idx in fps_hits:
            if 0 < (f_idx - r_idx) < 40:
                start_idx = max(0, r_idx - 8)
                end_idx = min(len(words), f_idx + 24)
                return (
                    text_addr + start_idx * 4,
                    text_off + start_idx * 4,
                    (end_idx - start_idx) * 4,
                )

    raise ValueError("Could not locate HidePlatformSpecificOptions() in .text.")


def find_patch_sites(f, fps_only: bool) -> list[tuple[int, int, str]]:
    """Dynamically locate all patch sites in librdr.so."""
    elf = parse_elf64(f)
    rodata_opts = locate_rodata_options(f, elf)
    if not rodata_opts:
        raise ValueError("No DisplayOption_* strings found in .rodata.")

    syms, enable_targets = find_symbols_and_plt(f, elf)

    if HIDE_FUNC_SYM in syms:
        func_vaddr, func_sz = syms[HIDE_FUNC_SYM]
        func_off = elf["vaddr_to_off"](func_vaddr)
        if func_off is None:
            raise ValueError(f"Could not map vaddr 0x{func_vaddr:x} to file offset.")
        if func_sz == 0:
            func_sz = 0x200
    else:
        func_vaddr, func_off, func_sz = fallback_locate_hide_func(f, elf, rodata_opts)
        enable_targets = set()  # rely on x1 string match in fallback mode

    f.seek(func_off)
    code = f.read(func_sz)
    sites = analyze_hide_function(code, func_vaddr, func_off, rodata_opts, enable_targets)
    if not sites:
        raise ValueError("Found HidePlatformSpecificOptions(), but matched 0 DisplayOption_* calls.")

    if fps_only:
        sites = [s for s in sites if s[2] == "DisplayOption_FrameRateLimit"]
        if not sites:
            raise ValueError("DisplayOption_FrameRateLimit call site not found.")

    return sites


def patch_librdr(
    input_path: Path,
    output_path: Path | None,
    fps_only: bool,
    dry_run: bool,
) -> None:
    with input_path.open("rb") as f:
        sites = find_patch_sites(f, fps_only)

    pending = [(off, orig, name) for off, orig, name in sites if orig != MOV_W2_1]
    already = [(off, orig, name) for off, orig, name in sites if orig == MOV_W2_1]

    print(f"Located {len(sites)} target site(s) ({len(already)} already patched, {len(pending)} to patch):")
    for off, orig, name in sites:
        orig_bytes = struct.pack("<I", orig).hex()
        status = "[ALREADY]" if orig == MOV_W2_1 else f"[{orig_bytes} -> {MOV_W2_1_BYTES.hex()}]"
        print(f"  0x{off:08x}  {status:24s}  {name}")

    if not pending:
        print("Nothing to patch.")
        return

    if dry_run:
        print("Dry-run mode: no files modified.")
        return

    target_path = input_path
    if output_path is not None and output_path.resolve() != input_path.resolve():
        print(f"Copying {input_path} -> {output_path} ...")
        shutil.copyfile(input_path, output_path)
        target_path = output_path

    with target_path.open("r+b") as f:
        for off, _, _ in pending:
            f.seek(off)
            f.write(MOV_W2_1_BYTES)

    print(f"Successfully patched {len(pending)} site(s) in: {target_path}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Version-independent FPS / graphics UI unlocker for Android RDR librdr.so."
    )
    parser.add_argument("input", type=Path, help="Path to librdr.so")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=None,
        help="Optional output path (if omitted, patches input file in-place)",
    )
    parser.add_argument(
        "--fps-only",
        action="store_true",
        help="Only unlock DisplayOption_FrameRateLimit",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Analyze ELF and print planned patches without writing",
    )
    args = parser.parse_args()

    try:
        patch_librdr(args.input, args.output, args.fps_only, args.dry_run)
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
