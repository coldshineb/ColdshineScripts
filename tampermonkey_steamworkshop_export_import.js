// ==UserScript==
// @name         Steam Workshop Manager - Export & Import
// @namespace    http://tampermonkey.net/
// @description  Batch export/subscribe with dynamic AppID detection. Works on any Steam page.
// @author       Coldshine
// @match        *://steamcommunity.com/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // =========================================================================
    // 工具函数：自动检测 AppID
    // =========================================================================
    function detectAppId() {
        // 1. 尝试从 URL 参数获取 (?appid=xxx)
        const params = new URLSearchParams(window.location.search);
        if (params.get('appid')) return params.get('appid');

        // 2. 尝试从路径获取 (/app/xxx)
        const pathMatch = window.location.pathname.match(/\/app\/(\d+)/);
        if (pathMatch) return pathMatch[1];

        // 3. 尝试从面包屑导航或页面链接中寻找
        // 很多页面会有 "All > appname > Workshop" 的链接
        const appLinks = document.querySelectorAll('a[href*="/app/"]');
        for (let link of appLinks) {
            const match = link.href.match(/\/app\/(\d+)/);
            if (match) return match[1];
        }

        return ""; // 没找到，留空让用户填
    }

    // =========================================================================
    // UI 构建
    // =========================================================================

    function createUI() {
        if (document.getElementById('swm-panel')) return;

        const currentAppId = detectAppId();

        const panel = document.createElement('div');
        panel.id = 'swm-panel';
        panel.style.cssText = `
            position: fixed; top: 80px; right: 20px;
            background: #171a21; color: #c6d4df; border: 1px solid #193a5b;
            width: 300px; z-index: 9999; box-shadow: 0 0 15px rgba(0,0,0,0.8);
            font-family: Arial, sans-serif; font-size: 13px; border-radius: 4px;
        `;

        // 标题栏
        const header = document.createElement('div');
        header.style.cssText = `background: #2a475e; padding: 10px; font-weight: bold; color: #66c0f4; display:flex; justify-content:space-between; align-items:center;`;
        header.innerHTML = `
            <span>🛠️ 创意工坊导出与导入</span>
            <span style="cursor:pointer; font-size:16px;" onclick="document.getElementById('swm-body').style.display = document.getElementById('swm-body').style.display === 'none' ? 'block' : 'none'">[-/+]</span>
        `;
        panel.appendChild(header);

        const body = document.createElement('div');
        body.id = 'swm-body';
        body.style.padding = "10px";

        // AppID 输入框 (关键修改)
        body.innerHTML += `
            <div style="margin-bottom: 10px; background: #000; padding: 5px; border-radius: 3px; border: 1px solid #333;">
                <label style="color:#8f98a0; font-size:11px;">目标游戏 AppID (自动/手动):</label>
                <input type="text" id="swm-appid-input" value="${currentAppId}" placeholder="例如 255710" style="
                    width: 100%; background: #222; border: 1px solid #444; color: #fff; padding: 4px; margin-top: 2px; box-sizing: border-box;
                ">
            </div>
        `;

        // Tab Buttons
        const tabContainer = document.createElement('div');
        tabContainer.style.cssText = "display: flex; gap: 5px; margin-bottom: 15px;";
        const btnStyle = `flex: 1; padding: 6px; background: #2a475e; border: none; color: #fff; cursor: pointer; border-radius: 2px;`;
        
        const exportTabBtn = document.createElement('button');
        exportTabBtn.innerText = "📤 抓取当前页";
        exportTabBtn.style.cssText = btnStyle;
        
        const importTabBtn = document.createElement('button');
        importTabBtn.innerText = "📥 批量订阅";
        importTabBtn.style.cssText = btnStyle + "background: #333; opacity: 0.7;";

        tabContainer.appendChild(exportTabBtn);
        tabContainer.appendChild(importTabBtn);
        body.appendChild(tabContainer);

        // Export View
        const exportView = document.createElement('div');
        exportView.id = 'swm-view-export';
        exportView.innerHTML = `
            <div style="font-size:11px; color:#aaa; margin-bottom:5px;">将会抓取当前页面所有显示的物品链接，并尝试自动翻页。</div>
            <div id="export-status" style="margin-bottom: 8px; color: #a4d007;">等待指令</div>
            <button id="btn-start-export" style="width: 100%; padding: 8px; background: #66c0f4; border: none; color: #1b2838; font-weight: bold; cursor: pointer;">开始抓取 & 导出</button>
        `;

        // Import View
        const importView = document.createElement('div');
        importView.id = 'swm-view-import';
        importView.style.display = 'none';
        importView.innerHTML = `
            <label style="display: block; margin-bottom: 8px; cursor: pointer; background: #3d4450; padding: 6px; text-align: center;">
                📂 读取 JSON 文件 <input type="file" id="json-file-input" accept=".json" style="display: none;">
            </label>
            <div id="import-status" style="margin-bottom: 8px; color: #aaa;">请选择文件...</div>
            <button id="btn-start-import" disabled style="width: 100%; padding: 8px; background: #333; border: none; color: #555; font-weight: bold; cursor: not-allowed;">开始订阅</button>
        `;

        body.appendChild(exportView);
        body.appendChild(importView);

        // Log Area
        const logArea = document.createElement('div');
        logArea.id = 'swm-log';
        logArea.style.cssText = `margin-top: 15px; height: 120px; background: #000; border: 1px solid #333; padding: 5px; overflow-y: auto; font-family: monospace; font-size: 11px; color: #ccc; white-space: pre-wrap;`;
        body.appendChild(logArea);

        panel.appendChild(body);
        document.body.appendChild(panel);

        // Events
        exportTabBtn.onclick = () => {
            exportView.style.display = 'block'; importView.style.display = 'none';
            exportTabBtn.style.opacity = '1'; exportTabBtn.style.background = '#2a475e';
            importTabBtn.style.opacity = '0.7'; importTabBtn.style.background = '#333';
        };
        importTabBtn.onclick = () => {
            exportView.style.display = 'none'; importView.style.display = 'block';
            importTabBtn.style.opacity = '1'; importTabBtn.style.background = '#2a475e';
            exportTabBtn.style.opacity = '0.7'; exportTabBtn.style.background = '#333';
        };

        document.getElementById('btn-start-export').addEventListener('click', runExportLogic);
        document.getElementById('json-file-input').addEventListener('change', handleFileSelect);
        document.getElementById('btn-start-import').addEventListener('click', runImportLogic);
    }

    function log(msg, color = "#ccc") {
        const area = document.getElementById('swm-log');
        const line = document.createElement('div');
        line.style.color = color;
        line.textContent = `> ${msg}`;
        area.appendChild(line);
        area.scrollTop = area.scrollHeight;
    }

    // =========================================================================
    // 逻辑：导出 (Export)
    // =========================================================================

    function parseExportHTML(htmlString) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlString, 'text/html');
        const itemsMap = new Map();

        // 通用抓取：抓取所有 workshop item 链接
        const allLinks = doc.querySelectorAll('a[href*="filedetails/?id="]');

        allLinks.forEach(aTag => {
            const href = aTag.href;
            const idMatch = href.match(/id=(\d+)/);
            if (!idMatch) return;
            const id = idMatch[1];
            
            let item = itemsMap.get(id) || { title: "Unknown Asset", link: href, thumb: "" };

            // 获取标题
            if (aTag.innerText && aTag.innerText.trim().length > 0 && aTag.innerText.trim() !== "View") {
                item.title = aTag.innerText.trim();
            }

            // 获取图片
            const innerImg = aTag.querySelector('img');
            if (innerImg) {
                item.thumb = innerImg.src;
            } else {
                const parent = aTag.closest('div'); 
                if (parent) {
                    const siblingImg = parent.querySelector('img');
                    if (siblingImg) item.thumb = siblingImg.src;
                }
            }
            itemsMap.set(id, item);
        });

        const items = Array.from(itemsMap.values());

        // 查找下一页 (Steam 通用翻页)
        let nextUrl = null;
        const pageControls = doc.querySelectorAll('.pagebtn');
        pageControls.forEach(btn => {
            if (btn.innerText.includes('>') || btn.innerText.includes('&gt;')) {
                nextUrl = btn.href;
            }
        });

        return { items, nextUrl };
    }

    async function runExportLogic() {
        const btn = document.getElementById('btn-start-export');
        const status = document.getElementById('export-status');
        btn.disabled = true; btn.style.background = "#333";
        
        let allItems = [];
        let currentUrl = window.location.href;
        let pageCount = 1;

        log("开始抓取...", "#66c0f4");

        try {
            while (currentUrl) {
                status.textContent = `正在读取第 ${pageCount} 页...`;
                
                // 如果是当前页，直接解析 DOM，无需 fetch (解决部分页面 fetch 权限问题)
                let text = "";
                if (currentUrl === window.location.href && pageCount === 1) {
                    text = document.documentElement.outerHTML;
                } else {
                    const res = await fetch(currentUrl);
                    text = await res.text();
                }
                
                const result = parseExportHTML(text);

                if (result.items.length === 0) {
                    log(`⚠️ 第 ${pageCount} 页未找到物品 (可能是非列表页)`, "#ffaa00");
                } else {
                    allItems = allItems.concat(result.items);
                    log(`✅ 第 ${pageCount} 页: +${result.items.length} 个 (共: ${allItems.length})`);
                }

                if (result.nextUrl && result.nextUrl !== currentUrl) {
                    currentUrl = result.nextUrl;
                    pageCount++;
                    await new Promise(r => setTimeout(r, 800));
                } else {
                    currentUrl = null;
                }
            }

            if (allItems.length === 0) {
                log("❌ 没有任何结果，请检查页面是否有工坊物品。", "#ff5555");
                btn.disabled = false; btn.style.background = "#66c0f4";
                return;
            }

            status.textContent = "完成!";
            log(`🎉 抓取结束! 总计 ${allItems.length} 个。下载中...`, "#a4d007");
            
            const blob = new Blob([JSON.stringify(allItems, null, 4)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `steam_workshop_export_${new Date().getTime()}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            
            btn.disabled = false; btn.style.background = "#66c0f4";

        } catch (e) {
            log(`错误: ${e.message}`, "#ff5555");
            btn.disabled = false;
        }
    }

    // =========================================================================
    // 逻辑：导入 (Import)
    // =========================================================================

    let importQueue = [];

    function handleFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const json = JSON.parse(e.target.result);
                if (Array.isArray(json)) {
                    importQueue = json;
                    document.getElementById('import-status').textContent = `已就绪: ${json.length} 个物品`;
                    log(`✅ JSON加载成功 (${json.length} 个物品)`, "#a4d007");
                    const btn = document.getElementById('btn-start-import');
                    btn.disabled = false; btn.style.background = "#a4d007"; btn.style.color = "#fff"; btn.style.cursor = "pointer";
                }
            } catch (err) { log(`JSON 解析失败: ${err.message}`, "#ff5555"); }
        };
        reader.readAsText(file);
    }

    function subscribeRequest(id, appId) {
        return new Promise((resolve, reject) => {
            if (!window.g_sessionID) { reject("无 SessionID"); return; }
            const data = new URLSearchParams();
            data.append('id', id); data.append('appid', appId); data.append('sessionid', window.g_sessionID);
            fetch('https://steamcommunity.com/sharedfiles/subscribe', {
                method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: data
            }).then(res => { if (res.ok) resolve(); else reject(`HTTP ${res.status}`); }).catch(err => reject(err));
        });
    }

    async function runImportLogic() {
        const appIdInput = document.getElementById('swm-appid-input');
        const targetAppId = appIdInput.value.trim();

        if (!targetAppId) {
            alert("❌ 请在上方输入框填写 AppID (例如 255710)");
            appIdInput.focus();
            return;
        }

        if (importQueue.length === 0) return;
        
        const btn = document.getElementById('btn-start-import');
        btn.disabled = true; btn.textContent = "执行中..."; btn.style.background = "#333";
        let success = 0; let fail = 0;

        log(`🚀 开始向 AppID [${targetAppId}] 订阅...`, "#66c0f4");

        for (let i = 0; i < importQueue.length; i++) {
            const item = importQueue[i];
            const id = item.link.match(/id=(\d+)/) ? item.link.match(/id=(\d+)/)[1] : null;
            const title = item.title || `Item ${i}`;
            document.getElementById('import-status').textContent = `进度: ${i + 1} / ${importQueue.length}`;

            if (!id) { log(`[跳过] 无效ID: ${title}`, "#ff5555"); fail++; continue; }

            try {
                await subscribeRequest(id, targetAppId);
                log(`[订阅] ${title}`, "#a4d007");
                success++;
            } catch (e) {
                log(`[失败] ${title}: ${e}`, "#ff5555");
                fail++;
            }
            // 延迟防封控
            await new Promise(r => setTimeout(r, 300 + Math.random() * 300));
        }
        log(`🏁 全部完成! 成功: ${success}, 失败: ${fail}`, "#66c0f4");
        btn.textContent = "已完成";
    }

    window.addEventListener('load', () => {
        if (location.hostname === 'steamcommunity.com') createUI();
    });

})();