# JD 岗位版本管理设计

## 背景
用户按岗位 JD 投递多份简历，当前 5 个简历版本已保存在 `resume-editor-data.versions`，但编辑器没有任何可见入口（`LeftPanel.vue` 未挂载），且版本不绑定目标岗位、JD 和匹配结果。

## 目标
- 顶部常驻「当前版本」切换器，随时切换、保存、新建。
- 左侧栏展示当前岗位版本卡片，点击打开版本管理器。
- 岗位版本管理器：按 JD 新建版本、编辑/保存版本信息与 JD、切换、更新、复制、删除、导出 JSON。
- 每个版本独立绑定 `targetRole`、`jobDescription`、`jdMatch`（匹配分析结果）。
- 保留现有 5 个版本，旧版本缺字段按「未关联 JD」处理。

## 数据层
- `ResumeVersion` 新增可选字段：`targetRole?`、`jobDescription?`、`jdMatch?: JdMatchResult | null`。
- `JdMatchResult`：`score`、`matched`、`missing`、`suggestions`、`analyzedAt?`。
- Store 新增 `jdMatch` 持久化状态；`loadVersion` 恢复内容 + JD 元数据 + 匹配结果；`saveVersion`/`updateActiveVersion` 同步保存这些元数据；`updateVersionMeta` 更新指定版本元数据；`duplicateVersion` 复制版本；`createVersionWithJd` 基于当前内容按 JD 创建新版本；`activeVersionDirty` 比较当前内容/元数据与激活版本快照。
- 切换版本时的未保存修改保护：`requestSwitchVersion` 在脏状态下挂起 `pendingSwitchVersionId`，由全局弹窗选择「保存并切换 / 放弃修改并切换 / 取消」。

## 界面
- `VersionSwitcher.vue`（顶部）：显示当前版本名与未保存状态；下拉列出全部版本、快捷保存/新建/管理入口。
- `VersionManagerDialog.vue`：左侧版本列表，右侧详情编辑与操作；支持「按 JD 新建版本」表单与匹配结果展示。
- `DirtySwitchDialog.vue`（全局）：处理切换时的未保存修改。
- `GuidePanel.vue`：顶部增加「当前岗位版本」卡片入口。
- `AiPanel.vue`：JD 匹配结果从局部 ref 改为 store `jdMatch`，分析完成自动写入当前版本。

## 验证
- `npx vue-tsc --noEmit` 通过。
- 实际编辑器验证：5 个版本保留、切换、新建/复制/删除、JD 绑定与匹配结果持久化、刷新后恢复、切换不互相污染。
