if (!ObjC.available) {
    throw new Error("Objective-C Runtime 不可用");
}

const {
    GKLocalPlayer,
    GKAchievementDescription,
    GKAchievement,
    NSMutableArray
} = ObjC.classes;

const _keptBlocks = [];
function keepBlock(block) {
    _keptBlocks.push(block);
    return block;
}

function reportInBatches(achievements, batchSize, index) {
    if (index >= achievements.length) {
        console.log("[+] 全部成就上报完成！请稍等几秒后在 Game Center 中下拉刷新查看。");
        return;
    }
    const end = Math.min(index + batchSize, achievements.length);
    const batch = NSMutableArray.array();
    for (let i = index; i < end; i++) {
        batch.addObject_(achievements[i]);
    }
    console.log(`[*] 正在上报第 ${index + 1} ~ ${end} 个成就 (共 ${achievements.length} 个)...`);

    const reportHandler = keepBlock(new ObjC.Block({
        retType: 'void',
        argTypes: ['object'],
        implementation: function (errPtr) {
            if (errPtr && !errPtr.isNull()) {
                const err = new ObjC.Object(errPtr);
                console.log(`[!] 上报出错 (${index + 1}~${end}): ${err.localizedDescription().toString()}`);
            } else {
                console.log(`[+] 第 ${index + 1} ~ ${end} 个成就上报成功`);
            }
            setTimeout(() => reportInBatches(achievements, batchSize, end), 1000);
        }
    }));
    GKAchievement.reportAchievements_withCompletionHandler_(batch, reportHandler);
}

function unlockAllMissingAchievements() {
    const player = GKLocalPlayer.localPlayer();
    if (!player.isAuthenticated()) {
        console.log("[!] 当前 Game Center 未登录！请先在系统设置登录 Game Center 并重启游戏后再试。");
        return;
    }
    console.log("[*] Game Center 已登录，玩家: " + player.displayName().toString());

    const descHandler = keepBlock(new ObjC.Block({
        retType: 'void',
        argTypes: ['object', 'object'],
        implementation: function (descsPtr, errPtr) {
            if (errPtr && !errPtr.isNull()) {
                console.log("[!] 获取成就列表失败: " + new ObjC.Object(errPtr).localizedDescription().toString());
                return;
            }
            if (!descsPtr || descsPtr.isNull()) {
                console.log("[!] 未获取到任何成就描述。");
                return;
            }
            const descriptions = new ObjC.Object(descsPtr);
            const total = descriptions.count();
            console.log(`[*] 从 Game Center 获取到总成就数: ${total}`);

            const allIds = [];
            for (let i = 0; i < total; i++) {
                const desc = descriptions.objectAtIndex_(i);
                allIds.push({
                    id: desc.identifier().toString(),
                    title: desc.title() ? desc.title().toString() : ""
                });
            }

            const loadAchHandler = keepBlock(new ObjC.Block({
                retType: 'void',
                argTypes: ['object', 'object'],
                implementation: function (achsPtr) {
                    const completedSet = new Set();
                    if (achsPtr && !achsPtr.isNull()) {
                        const existing = new ObjC.Object(achsPtr);
                        for (let i = 0; i < existing.count(); i++) {
                            const ach = existing.objectAtIndex_(i);
                            if (ach.isCompleted() || ach.percentComplete() >= 100.0) {
                                completedSet.add(ach.identifier().toString());
                            }
                        }
                    }

                    const toUnlock = [];
                    for (const item of allIds) {
                        if (!completedSet.has(item.id)) {
                            const ach = GKAchievement.alloc().initWithIdentifier_(item.id);
                            ach.setPercentComplete_(100.0);
                            ach.setShowsCompletionBanner_(false);
                            toUnlock.push(ach);
                        }
                    }

                    console.log(`[*] 已解锁: ${completedSet.size} 个，待解锁: ${toUnlock.length} 个`);
                    if (toUnlock.length === 0) {
                        console.log("[+] 所有成就已全部解锁，无需操作。");
                        return;
                    }
                    reportInBatches(toUnlock, 15, 0);
                }
            }));
            GKAchievement.loadAchievementsWithCompletionHandler_(loadAchHandler);
        }
    }));
    GKAchievementDescription.loadAchievementDescriptionsWithCompletionHandler_(descHandler);
}

setTimeout(unlockAllMissingAchievements, 1000);
