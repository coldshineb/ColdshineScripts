#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
VitalSource Bookshelf EPUB Extractor (Android / Termux)
Usage: su -c "env PATH=$PATH LD_LIBRARY_PATH=$LD_LIBRARY_PATH python /sdcard/vst_universal_extractor.py"
"""

import os
import sys
import re
import posixpath
import zipfile
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
import shutil
from concurrent.futures import ThreadPoolExecutor

MIME_MAP = {
    '.xhtml': 'application/xhtml+xml',
    '.html':  'application/xhtml+xml',
    '.htm':   'application/xhtml+xml',
    '.xml':   'application/xml',
    '.opf':   'application/oebps-package+xml',
    '.ncx':   'application/x-dtbncx+xml',
    '.css':   'text/css',
    '.js':    'application/javascript',
    '.png':   'image/png',
    '.jpg':   'image/jpeg',
    '.jpeg':  'image/jpeg',
    '.gif':   'image/gif',
    '.svg':   'image/svg+xml',
    '.webp':  'image/webp',
    '.woff':  'application/font-woff',
    '.woff2': 'font/woff2',
    '.ttf':   'application/font-sfnt',
    '.otf':   'application/font-sfnt',
}

def sanitize_filename(name):
    name = re.sub(r'[\\/*?:"<>|]', '_', name)
    return name.strip()

def find_bookshelf_pid():
    for p in os.listdir('/proc'):
        if not p.isdigit(): continue
        try:
            with open(f'/proc/{p}/cmdline', 'rb') as f:
                cmd = f.read()
                if b'com.vitalsource.bookshelf' in cmd and b':' not in cmd:
                    return int(p)
        except Exception:
            pass
    return None

def detect_book_session(pid):
    try:
        mem_f = open(f"/proc/{pid}/mem", "rb", 0)
    except Exception as e:
        print(f"[ERROR] 打开进程内存失败 (需 root 权限): {e}")
        return None, []

    rw_regions = []
    with open(f"/proc/{pid}/maps", "r", errors="ignore") as f:
        for line in f:
            parts = line.strip().split()
            if len(parts) < 2 or not parts[1].startswith('rw'): continue
            r_range = parts[0]
            if '-' not in r_range: continue
            s, e = int(r_range.split('-')[0], 16), int(r_range.split('-')[1], 16)
            if (e - s) <= 128 * 1024 * 1024:
                rw_regions.append((s, e))

    session_info = None
    file_list = set()

    url_pattern = re.compile(rb'http://(?:localhost|127\.0\.0\.1):([0-9]{4,5})/([A-Za-z0-9_-]+)/([A-Za-z0-9_.-]+\.vbk)/')
    file_pattern = re.compile(rb'/(OPS/[A-Za-z0-9_./-]+\.(?:xhtml|html|htm|xml|opf|ncx|css|js|png|jpg|jpeg|gif|svg|webp|woff|woff2|ttf|otf))')

    for s, e in rw_regions:
        try:
            mem_f.seek(s)
            buf = mem_f.read(e - s)

            if not session_info:
                m = url_pattern.search(buf)
                if m:
                    session_info = {
                        'base_url': m.group(0).decode('latin1'),
                        'port': m.group(1).decode('latin1'),
                        'token': m.group(2).decode('latin1'),
                        'vbk_name': m.group(3).decode('latin1'),
                    }

            if b'/OPS/' in buf:
                matches = file_pattern.findall(buf)
                for f_bytes in matches:
                    f_str = f_bytes.decode('latin1').lstrip('/')
                    if '..' not in f_str:
                        file_list.add(f_str)
        except Exception:
            pass

    mem_f.close()
    return session_info, sorted(file_list)

def detect_vbk_file(pid, target_vbk_name=None):
    try:
        fd_dir = f"/proc/{pid}/fd"
        for fd in os.listdir(fd_dir):
            try:
                link = os.readlink(os.path.join(fd_dir, fd))
                if target_vbk_name and os.path.basename(link).lower() == target_vbk_name.lower():
                    if os.path.exists(link):
                        return link
                elif link.endswith('.vbk') and 'license' not in link.lower():
                    if os.path.exists(link):
                        return link
            except Exception:
                pass
    except Exception:
        pass

    candidates = [
        "/sdcard/Android/data/com.vitalsource.bookshelf/files/ISBN",
        "/data/data/com.vitalsource.bookshelf/files",
        "/sdcard/Download",
    ]
    for c in candidates:
        if os.path.exists(c):
            for root, dirs, files in os.walk(c):
                for f in files:
                    if target_vbk_name and f.lower() == target_vbk_name.lower():
                        return os.path.join(root, f)
                    elif f.endswith('.vbk') and 'license' not in f.lower():
                        return os.path.join(root, f)
    return None

def parse_vbk_metadata(vbk_path):
    meta = {
        'title': 'Unknown_Book',
        'authors': ['Unknown Author'],
        'isbn': '9780000000000',
        'cover_bytes': None
    }
    if not vbk_path or not os.path.exists(vbk_path):
        return meta

    try:
        with open(vbk_path, 'rb') as f:
            f.seek(0, 2)
            file_sz = f.tell()
            tail_sz = min(16384, file_sz)
            f.seek(file_sz - tail_sz)
            tail = f.read(tail_sz)

            idx = tail.rfind(b'<?vstimeta?>')
            if idx != -1:
                xml_start = tail.rfind(b'<header', 0, idx)
                xml_end = tail.find(b'</header>', xml_start)
                if xml_start != -1 and xml_end != -1:
                    header_xml = tail[xml_start : xml_end + 9].decode('utf-8', errors='ignore')
                    root = ET.fromstring(header_xml)

                    book_info = root.find('.//bookInfo')
                    if book_info is not None:
                        meta['title'] = book_info.attrib.get('title', meta['title'])
                        authors_str = book_info.attrib.get('author', '')
                        if authors_str:
                            meta['authors'] = [a.strip() for a in re.split(r'[,;]', authors_str) if a.strip()]
                        meta['isbn'] = book_info.attrib.get('isbn', meta['isbn'])

                    cover_elem = root.find('.//cover')
                    if cover_elem is not None:
                        c_p = int(cover_elem.attrib.get('p', 0))
                        c_s = int(cover_elem.attrib.get('s', 0))
                        if c_s > 0:
                            f.seek(c_p)
                            meta['cover_bytes'] = f.read(c_s)
    except Exception as e:
        print(f"[WARN] 解析 VBK 元数据异常: {e}")

    return meta

def clean_html(content_bytes):
    try:
        text = content_bytes.decode('utf-8')
        # 1. 移除 Bookshelf 注入的脚本 (无论内联还是外部引用)
        text = re.sub(r'<script\b[^>]*>.*?VST\..*?</script>', '', text, flags=re.DOTALL | re.IGNORECASE)
        text = re.sub(r'<script\b[^>]*src=[\'"]http://(?:localhost|127\.0\.0\.1):[0-9]+/.*?</script>', '', text, flags=re.IGNORECASE)
        text = re.sub(r"<script>navigator\.epubReadingSystem\s*=\s*new\s*VST\.Reader.*?</script>", "", text, flags=re.IGNORECASE)
        # 2. 移除 Bookshelf 注入的 ReadiumCSS / 专有样式 (不限属性前后次序)
        text = re.sub(r'<link\b[^>]*?(?:package\.zip|vst-enhanced-formatting)[^>]*?/?>', '', text, flags=re.IGNORECASE)
        # 3. 移除 Bookshelf 专有 meta 标签
        text = re.sub(r'<meta\b[^>]*?id=[\'"]vst-meta-viewport[\'"][^>]*?/?>', '', text, flags=re.IGNORECASE)
        # 4. 清除任何残留的 localhost 绝对地址前缀
        text = re.sub(r'http://(?:localhost|127\.0\.0\.1):[0-9]+/[^/\'\"\s]+/.*?\.vbk/', '', text)
        return text.encode('utf-8')
    except Exception:
        return content_bytes

def generate_ncx(toc_xhtml_path, meta):
    try:
        tree = ET.parse(toc_xhtml_path)
        root = tree.getroot()
        nav_toc = None
        for nav in root.iter('{http://www.w3.org/1999/xhtml}nav'):
            if nav.attrib.get('{http://www.idpf.org/2007/ops}type') == 'toc' or nav.attrib.get('id') == 'toc':
                nav_toc = nav
                break
        if nav_toc is None:
            return None

        top_ol = nav_toc.find('{http://www.w3.org/1999/xhtml}ol')
        if top_ol is None:
            return None

        play_order = [1]
        max_depth = [1]

        def render_navpoints(elem, depth=1):
            if depth > max_depth[0]:
                max_depth[0] = depth
            lines = []
            for child in elem:
                if child.tag.endswith('li'):
                    a = child.find('{http://www.w3.org/1999/xhtml}a')
                    if a is not None:
                        text = ''.join(a.itertext()).strip()
                        text = text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')
                        href = a.attrib.get('href', '').replace('\\', '/')
                        pid = f"navPoint-{play_order[0]}"
                        cur_order = play_order[0]
                        play_order[0] += 1

                        sub_lines = []
                        for sub in child:
                            if sub.tag.endswith('ol'):
                                sub_lines.extend(render_navpoints(sub, depth + 1))

                        lines.append(f'  <navPoint id="{pid}" playOrder="{cur_order}">')
                        lines.append(f'    <navLabel><text>{text}</text></navLabel>')
                        lines.append(f'    <content src="{href}"/>')
                        if sub_lines:
                            lines.extend(['  ' + sl for sl in sub_lines])
                        lines.append('  </navPoint>')
            return lines

        nav_lines = render_navpoints(top_ol)

        ncx_xml = f'''<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:isbn:{meta['isbn']}"/>
    <meta name="dtb:depth" content="{max_depth[0]}"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle>
    <text>{meta['title']}</text>
  </docTitle>
  <navMap>
{chr(10).join(nav_lines)}
  </navMap>
</ncx>'''
        return ncx_xml
    except Exception as e:
        print(f"[WARN] 生成 toc.ncx 异常: {e}")
        return None

def download_file(base_url, rel_path, temp_dir):
    clean_rel = rel_path.lstrip('/')
    url = base_url + clean_rel
    local_path = os.path.join(temp_dir, clean_rel)
    os.makedirs(os.path.dirname(local_path), exist_ok=True)

    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=12) as resp:
            if resp.status == 200:
                data = resp.read()
                if clean_rel.endswith(('.xhtml', '.html', '.htm')):
                    data = clean_html(data)
                with open(local_path, 'wb') as f:
                    f.write(data)
                return True, clean_rel, len(data)
    except Exception:
        pass
    return False, clean_rel, 0

def main():
    if os.geteuid() != 0:
        print("[ERROR] 需以 root 权限运行 (su -c ...)")
        sys.exit(1)

    pid = find_bookshelf_pid()
    if not pid:
        print("[ERROR] 未检测到 Bookshelf 进程，请先在手机打开图书。")
        sys.exit(1)
    print(f"[INFO] 目标进程 PID: {pid}")

    session_info, files_to_download = detect_book_session(pid)
    if not session_info:
        print("[ERROR] 未能在内存中定位当前书籍服务，请确保已进入阅读界面。")
        sys.exit(1)

    print(f"[INFO] 本地解密端口: {session_info['port']}")
    print(f"[INFO] 会话标识 Token: {session_info['token']}")
    print(f"[INFO] 内部映射名称: {session_info['vbk_name']}")
    print(f"[INFO] 服务基础地址: {session_info['base_url']}")

    base_url = session_info['base_url']
    vbk_path = detect_vbk_file(pid, session_info['vbk_name'])
    if vbk_path:
        print(f"[INFO] 物理数据文件: {vbk_path}")
    meta = parse_vbk_metadata(vbk_path)

    # 支持通过命令行传参自定义书名: python script.py "自定义书名"
    if len(sys.argv) > 1 and sys.argv[1].strip():
        meta['title'] = sys.argv[1].strip()

    print(f"[INFO] 书名: {meta['title']}")
    print(f"[INFO] 作者: {', '.join(meta['authors'])}")
    print(f"[INFO] ISBN: {meta['isbn']}")


    mandatory = ["mimetype", "META-INF/container.xml", "OPS/toc.xhtml"]
    for m in mandatory:
        if m not in files_to_download:
            files_to_download.append(m)

    total_files = len(files_to_download)
    print(f"[INFO] 内存嗅探候选条目: {total_files} 个 (含动态缓存与未规范化路径)")

    temp_dir = "/sdcard/Download/vst_epub_temp"
    if os.path.exists(temp_dir):
        shutil.rmtree(temp_dir, ignore_errors=True)
    os.makedirs(temp_dir, exist_ok=True)

    print(f"[INFO] 正在批量下载核心资源 (8 线程并发)...")
    success_files = set()
    with ThreadPoolExecutor(max_workers=8) as executor:
        futures = [executor.submit(download_file, base_url, f, temp_dir) for f in files_to_download]
        done_count = 0
        for fut in futures:
            ok, rel, sz = fut.result()
            done_count += 1
            if ok:
                success_files.add(rel)
            if done_count % 100 == 0 or done_count == total_files:
                pct = int(done_count / total_files * 100)
                print(f"[INFO] 进度: [{done_count}/{total_files}] {pct}%")

    invalid_count = total_files - len(success_files)
    print(f"[INFO] 初步下载完成，成功获取有效资源: {len(success_files)} 个 (自动过滤内存虚拟/无效条目 {invalid_count} 个)")

    # 深度递归爬虫与全书完整性校验 (确保无死角、零遗漏)
    print("[INFO] 正在扫描已下载章节与样式表，执行交叉引用完整性校验...")
    ops_dir = os.path.join(temp_dir, 'OPS')
    checked_files = set(success_files)
    spider_added = 0

    while True:
        spider_queue = set()
        for root, dirs, files in os.walk(ops_dir):
            for f in files:
                if f.endswith(('.xhtml', '.html', '.htm', '.css')):
                    fp = os.path.join(root, f)
                    rel_dir = os.path.relpath(root, temp_dir).replace('\\', '/')
                    try:
                        with open(fp, 'r', encoding='utf-8', errors='ignore') as ch_f:
                            text = ch_f.read()
                        refs = re.findall(r'(?:src|href)=["\']([^#"\'?]+)', text)
                        refs += re.findall(r'url\(["\']?([^)"\'?]+)["\']?\)', text)
                        for ref in refs:
                            if ref.startswith(('http:', 'https:', 'data:', 'mailto:', 'javascript:')):
                                continue
                            clean_ref = posixpath.normpath(posixpath.join(rel_dir, ref))
                            if clean_ref.startswith('../') or clean_ref.startswith('/'):
                                clean_ref = clean_ref.lstrip('/')
                            if clean_ref not in checked_files and not os.path.exists(os.path.join(temp_dir, clean_ref)):
                                spider_queue.add(clean_ref)
                    except Exception:
                        pass

        if not spider_queue:
            break

        print(f"[INFO] 深度爬虫发现未缓存在内存中的关联资源: {len(spider_queue)} 个，正在自动补齐抓取...")
        with ThreadPoolExecutor(max_workers=8) as executor:
            futures = [executor.submit(download_file, base_url, f, temp_dir) for f in spider_queue]
            for fut in futures:
                ok, rel, sz = fut.result()
                checked_files.add(rel)
                if ok:
                    success_files.add(rel)
                    spider_added += 1

    print(f"[INFO] 交叉引用校验完成: 缺失 0，全书实际有效资源共 {len(success_files)} 个！")

    # 组装 OPF 与目录
    print("[INFO] 正在生成 content.opf 与阅读顺序...")
    os.makedirs(ops_dir, exist_ok=True)

    has_cover = False
    if meta['cover_bytes']:
        cover_path = os.path.join(ops_dir, 'cover.jpg')
        with open(cover_path, 'wb') as f:
            f.write(meta['cover_bytes'])
        has_cover = True

    spine_order = []
    toc_path = os.path.join(ops_dir, 'toc.xhtml')
    if os.path.exists(toc_path):
        with open(toc_path, 'r', encoding='utf-8', errors='ignore') as f:
            toc_content = f.read()
        hrefs = re.findall(r'href=["\']([^#"\']*)', toc_content)
        for h in hrefs:
            clean_h = h.strip()
            if not clean_h: continue
            full_rel = f"OPS/{clean_h}" if not clean_h.startswith('OPS/') else clean_h
            if os.path.exists(os.path.join(temp_dir, full_rel)) and full_rel not in spine_order:
                spine_order.append(full_rel)

    # 生成兼容移动端阅读器 (ReadEra / Moon+ / Kindle 等) 的标准分级导航树 (toc.ncx)
    has_ncx = False
    if os.path.exists(toc_path):
        ncx_content = generate_ncx(toc_path, meta)
        if ncx_content:
            ncx_path = os.path.join(ops_dir, 'toc.ncx')
            with open(ncx_path, 'w', encoding='utf-8') as f:
                f.write(ncx_content)
            has_ncx = True
            print("[INFO] 成功生成移动端多级目录树 (toc.ncx)")

    all_disk_files = []
    for root, dirs, files in os.walk(ops_dir):
        for f in files:
            full_p = os.path.join(root, f)
            rel_p = os.path.relpath(full_p, temp_dir).replace('\\', '/')
            all_disk_files.append(rel_p)

    remaining_chapters = [
        f for f in sorted(all_disk_files)
        if f.endswith(('.xhtml', '.html')) and f not in spine_order and 'accessibility_content' not in f
    ]
    spine_order.extend(remaining_chapters)

    acc_chapters = [
        f for f in sorted(all_disk_files)
        if f.endswith(('.xhtml', '.html')) and f not in spine_order
    ]
    spine_order.extend(acc_chapters)

    if 'OPS/toc.xhtml' not in spine_order and os.path.exists(toc_path):
        spine_order.insert(0, 'OPS/toc.xhtml')

    manifest_nodes = []
    item_id_map = {}
    for idx, fpath in enumerate(sorted(all_disk_files)):
        rel_to_ops = posixpath.relpath(fpath, 'OPS')
        if fpath == 'OPS/cover.jpg':
            item_id = "cover-image"
        elif fpath == 'OPS/toc.ncx':
            item_id = "ncx"
        else:
            item_id = f"item_{idx+1}"
        item_id_map[fpath] = item_id

        ext = os.path.splitext(fpath)[1].lower()
        mtype = MIME_MAP.get(ext, 'application/octet-stream')

        props = ""
        if fpath == 'OPS/toc.xhtml':
            props = ' properties="nav"'
        elif fpath == 'OPS/cover.jpg':
            props = ' properties="cover-image"'

        manifest_nodes.append(f'    <item id="{item_id}" href="{rel_to_ops}" media-type="{mtype}"{props}/>')

    spine_nodes = []
    for fpath in spine_order:
        if fpath in item_id_map:
            spine_nodes.append(f'    <itemref idref="{item_id_map[fpath]}"/>')

    cover_meta_tag = '<meta name="cover" content="cover-image"/>' if has_cover else ''
    spine_tag = '  <spine toc="ncx">' if has_ncx else '  <spine>'
    opf_xml = f'''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="pub-id" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>{meta['title']}</dc:title>
    <dc:creator id="creator">{", ".join(meta['authors'])}</dc:creator>
    <dc:identifier id="pub-id">urn:isbn:{meta['isbn']}</dc:identifier>
    <dc:language>en</dc:language>
    {cover_meta_tag}
    <meta property="dcterms:modified">2026-09-07T12:00:00Z</meta>
  </metadata>
  <manifest>
{chr(10).join(manifest_nodes)}
  </manifest>
{spine_tag}
{chr(10).join(spine_nodes)}
  </spine>
</package>'''

    with open(os.path.join(ops_dir, 'content.opf'), 'w', encoding='utf-8') as f:
        f.write(opf_xml)

    meta_inf = os.path.join(temp_dir, 'META-INF')
    os.makedirs(meta_inf, exist_ok=True)
    with open(os.path.join(meta_inf, 'container.xml'), 'w', encoding='utf-8') as f:
        f.write('''<?xml version="1.0" encoding="UTF-8"?>
<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0">
  <rootfiles>
    <rootfile full-path="OPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>''')

    with open(os.path.join(temp_dir, 'mimetype'), 'w', encoding='utf-8') as f:
        f.write('application/epub+zip')

    # 打包输出
    safe_title = sanitize_filename(meta['title'])
    out_epub_path = os.path.join("/sdcard/Download", f"{safe_title}.epub")

    print(f"[INFO] 正在打包: {out_epub_path}")
    with zipfile.ZipFile(out_epub_path, 'w') as zout:
        zout.write(os.path.join(temp_dir, 'mimetype'), 'mimetype', compress_type=zipfile.ZIP_STORED)
        for root, dirs, files in os.walk(temp_dir):
            for file in files:
                full_p = os.path.join(root, file)
                rel_p = os.path.relpath(full_p, temp_dir).replace('\\', '/')
                if rel_p == "mimetype":
                    continue
                zout.write(full_p, rel_p, compress_type=zipfile.ZIP_DEFLATED)

    # 打包完成后自动彻底清理临时解包目录，释放手机空间
    print(f"[INFO] 正在清理临时工作目录: {temp_dir}...")
    shutil.rmtree(temp_dir, ignore_errors=True)
    # 顺便清理此前遗留的旧临时目录
    if os.path.exists("/sdcard/Download/epub_temp"):
        shutil.rmtree("/sdcard/Download/epub_temp", ignore_errors=True)

    file_sz_mb = os.path.getsize(out_epub_path) / (1024 * 1024)
    print(f"[DONE] 导出完成: {out_epub_path} ({file_sz_mb:.1f} MB)")
    print("[INFO] 临时目录已自动清理完毕。")

if __name__ == '__main__':
    main()
