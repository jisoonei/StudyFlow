"""Package the isolated output after check.py. No upload or account access."""
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(sys.argv[1]) / "weapp"
app = json.loads((root / "app.json").read_text())
if "本机体验" not in app["window"]["navigationBarTitleText"]:
    raise ValueError("not an offline build")
project = json.loads((root / "project.config.json").read_text())
if project["appid"] != "touristappid":
    raise ValueError("unexpected AppID")
project["setting"]["urlCheck"] = True
project["projectname"] = "studyflow-offline-preview-n"
project.pop("srcMiniprogramRoot", None)
project["miniprogramRoot"]="./"
project["appid"]=""
extra = "5. 学习搭子可试“25分钟安排两项”“换一个”“近七天变化”。推荐不会自动启动专注。\n6. 试试“我要学英语30分钟” → “练听力” → “改成15分钟”，可预填待办或准备专注。\n" if "--insights" in sys.argv[3:] else ""
with ZipFile(sys.argv[2], "x", ZIP_DEFLATED) as z:
    z.writestr("README.txt", """萌爪伴学 · N 本机体验版
解压到独立目录，在微信开发者工具中导入 StudyFlow-Preview 文件夹，选择小程序，编译。
导入时填写自己的微信小程序 AppID，再点预览，使用有权限的微信扫码。无需绑定微信、输入密码、开通云开发或上传代码。
只填 AppID，切勿填写 AppSecret。此版本仅供模拟器或手机本机走查。
我的 → 预览登录页可查看登录分流，输入已禁用。底栏中央进入本地学习搭子。首页有荣誉小窝、统计、前台提醒和倒数日。初始示例中，点昨天的书可领取小票。没有微信后台推送、云同步或真实模型。
首次使用时首页示例为今日 20 分钟、目标 60 分钟。可在计划页新建任务，点去专注，正计时后结束，再看首页和历史。
首页 → 统计与历史 → 备考全程。内置 180 天虚构样本，点日期可设起点，点科目可查记录。
本轮统一体验
1. 在计划中给待办添加提醒，试试暂停与恢复。在首页添加考试倒数日，再回首页查看。
2. 在学习搭子输入“下次提醒”“考试倒数”“我有15分钟”，点准备专注。只有点开始才会计时。
3. 暂停后试着从另一项任务去专注，原关联应当保留。结束并保存后，原任务的提醒不再生效。
4. 学习提醒按设备本地时间执行，30 分钟内重新打开可补提醒。学习统计按北京时间。
""" + extra + """体验 N · 科目旁点「科目有什么用？」可看说明。无科目时第一次新建自动提示，示例账号已有科目。
在「我的」打开「预览登录页」，试试账号与同步说明。
示例只存在本机，不会同步网页。不要填写隐私信息。请勿提审或发布。
""")
    for file in sorted(root.rglob("*")):
        if file.is_symlink():
            raise ValueError("unexpected link")
        if not file.is_file():
            continue
        name = file.relative_to(root).as_posix()
        content = file.read_bytes()
        if name == "project.config.json":
            content = json.dumps(project, ensure_ascii=False).encode()
        elif name.startswith("pages/") and name.endswith(".json"):
            page = json.loads(content)
            page["navigationBarTitleText"] = "体验 N · " + page.get("navigationBarTitleText", "萌爪伴学")
            content = json.dumps(page, ensure_ascii=False).encode()
        z.writestr("StudyFlow-Preview/" + name, content)
