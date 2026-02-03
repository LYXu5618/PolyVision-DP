
# ViscoFlow Monitor - 编译与安装手册

本文档说明如何从源代码生成适用于 Windows (.exe) 和 macOS (.dmg) 的桌面安装程序。

## 1. 前提条件

确保您的电脑已安装 Node.js (推荐 v18+ 版本)。
在终端输入 `node -v` 即可检查。

## 2. 获取管理员权限 (重要)

编译过程涉及系统文件操作，必须使用管理员权限运行终端。

*   **快捷方式**: 右键点击 Windows 开始菜单 -> 选择 **终端 (管理员)** 或 **PowerShell (管理员)**。
*   **命令方式**:
    *   如果使用 PowerShell: `Start-Process powershell -Verb runAs`
    *   如果使用 CMD: `powershell -Command "Start-Process powershell -Verb runAs"`

## 3. 进入项目目录

在打开的管理员窗口中，使用以下命令进入您的代码文件夹 (请根据实际路径修改):

```powershell
cd -Path "E:\Downloads\viscoflow"
```

## 4. 修复“脚本执行被禁用”错误 (仅需执行一次)

如果运行 `npm` 命令时提示系统禁用脚本，请执行以下命令：

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```
出现提示时输入 `y` 并按回车。

## 5. 安装依赖 (使用国内镜像加速)

在管理员窗口执行：

```bash
npm install --ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ --ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
```

## 6. 生成安装包

运行编译任务：

```bash
npm run electron:build --ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
```

## 7. 查找安装文件

编译成功后，查看项目根目录下的 `dist-electron` 文件夹：
*   `ViscoFlow Monitor Setup 2.0.0.exe` (这就是安装包)。

## 8. 常见问题排查

**错误 1: npm 脚本执行被禁用**
*   **解决方法**: 参考第 4 步，运行 `Set-ExecutionPolicy`。

**错误 2: 系统找不到指定的路径**
*   **原因**: 文件夹位置不对。参考第 3 步，使用 `cd` 命令进入正确的代码目录。

**错误 3: 下载 nsis 失败或编译卡住**
*   **解决方法**: 确保第 6 步的命令中完整包含了 `--ELECTRON_BUILDER_BINARIES_MIRROR` 参数。