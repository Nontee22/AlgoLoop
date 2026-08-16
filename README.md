# AlgoLoop v4

AlgoLoop 是一款 Windows 本地桌面端间隔复习工具，用来把算法题练习变成稳定、可持续的日常循环。

## 开发运行

要求 Node.js 20 或更高版本。

```powershell
npm install
npm run dev
```

也可以直接双击 `启动源码.bat`、`run-source.bat`（或兼容入口 `启动.bat`）。脚本会检查 Node.js/npm，首次运行时自动安装依赖，并在缺少 Electron 运行时时自动补齐。实际批处理逻辑使用纯 ASCII 内容，避免 Windows `cmd` 代码页导致中文脚本解析失败。

## 验证与构建

```powershell
npm test
npm run typecheck
npm run build
npm run dist
```

`npm run dist` 在 `release/` 生成 Windows x64 单文件绿色便携版。它不会安装、写入注册表或创建快捷方式。

当前绿色版为 `4.0.1`：`release/AlgoLoop-4.0.1-portable-x64.exe`。

## 数据位置

源码开发模式的数据保存在项目根目录的 `AlgoLoop-data/v4/`；绿色便携版的数据保存在程序同目录的 `AlgoLoop-data/v4/`，移动程序时连同该目录一起移动即可。只有普通的非绿色打包构建才使用 Electron 的系统 `userData/v4/`。核心文件为：

- `state.json`：当前状态
- `state.json.bak`：安全备份
- `state.json.tmp`：原子写入临时文件

应用不会读取或迁移旧版 Python 项目的业务数据。源码模式和绿色版都不会静默写入 `%APPDATA%`；所有业务数据与 Electron 运行数据分别集中在源码根目录或便携程序旁的 `AlgoLoop-data/` 中。

## 题库 Index

题库表格会在“题目”列前显示一个由前端自动生成的 `Index` 列：

```text
Index | 题目 | 学习状态 | 复习阶段 | 加入日期
  1   | 两数之和
  2   | 最长回文子串
  3   | 二叉树层序遍历
```

- Index 从 `1` 开始，按当前页面中的可见顺序自动编号。
- 搜索题目或按阶段筛选后，当前结果会重新从 `1` 编号。
- 清除筛选后自动恢复完整题库的显示编号。
- Index 仅用于前端展示，不会写入 `state.json`。
- Index 不会替代或修改题目的 UUID，也不会影响创建顺序、复习阶段、任务调度、导入、删除和进度数据。

## 导入格式

推荐每行使用 `题目名称<Tab>链接`；也支持 CSV 双列和仅题名单列。链接只接受 `http` 或 `https`。

长链接可以直接粘贴：导入框不会进行软换行；如果来源文本已经把 URL 硬拆成多行，解析器会自动合并标题下一行的 URL、查询参数续行、缩进续行、长 URL 片段和多行 CSV 链接。预览会用 `起始行–结束行` 标出自动合并的记录。空行可作为明确的记录边界。
