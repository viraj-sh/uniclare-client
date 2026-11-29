# nuitka-project-set: MACOS_MIN = __import__("os").getenv("MACOSX_DEPLOYMENT_TARGET", "11.0")
# nuitka-project-set: ASSETS = __import__("os").path.abspath(".github/assets")
# nuitka-project-set: APPHELPER = __import__("PyObjCTools.AppHelper", fromlist=["x"]).__file__ if __import__("sys").platform == "darwin" else ""
#
# nuitka-project-if: {OS} == "Darwin":
#    nuitka-project: --mode=app
#    nuitka-project: --macos-app-icon={ASSETS}/icon.icns
#    nuitka-project: --macos-app-macos-min-version={MACOS_MIN}
#    nuitka-project: --include-module=PyObjCTools.MachSignals
#    nuitka-project: --include-module=webview.platforms.cocoa
#    nuitka-project: --nofollow-import-to=PyObjCTools.AppHelper
#    nuitka-project: --include-data-files={APPHELPER}=PyObjCTools/AppHelper.py
# nuitka-project-else:
#    nuitka-project: --mode=standalone
#
# nuitka-project-if: {OS} == "Linux":
#    nuitka-project: --linux-create-installer
#    nuitka-project: --product-version="3.1.0"
#    nuitka-project: --linux-icon={ASSETS}/icon.png
#    nuitka-project: --enable-plugin=pyqt6
#    nuitka-project: --include-module=webview.platforms.qt
#    nuitka-project: --include-package=qtpy
# nuitka-project-if: {OS} == "Windows":
#    nuitka-project: --zig
#    nuitka-project: --windows-console-mode=attach
#    nuitka-project: --windows-icon-from-ico={ASSETS}/favicon.ico
#    nuitka-project: --include-module=webview.platforms.winforms
#    nuitka-project: --include-module=webview.platforms.edgechromium
# nuitka-project-if: {OS} != "Linux":
#    nuitka-project: --nofollow-import-to=PyQt6
#    nuitka-project: --nofollow-import-to=qtpy
#    nuitka-project: --nofollow-import-to=webview.platforms.qt
#
# nuitka-project: --assume-yes-for-downloads
# nuitka-project: --product-name=Uniclare
# nuitka-project: --company-name=viraj-sh
# nuitka-project: --file-description="Uniclare desktop client"
# nuitka-project: --file-version="3.1.0"
# nuitka-project: --output-dir=build/nuitka
# nuitka-project: --include-package=uniclare_client
# nuitka-project: --include-package-data=uniclare_client
# nuitka-project: --include-package-data=webview
# nuitka-project: --nofollow-import-to=uniclare_client.interfaces.cli
# nuitka-project: --nofollow-import-to=uniclare_client.interfaces.mcp
# nuitka-project: --nofollow-import-to=typer
# nuitka-project: --nofollow-import-to=fastmcp
# nuitka-project: --nofollow-import-to=keyring
# nuitka-project: --nofollow-import-to=webview.platforms.gtk
# nuitka-project: --nofollow-import-to=webview.platforms.android
# nuitka-project: --noinclude-pytest-mode=nofollow
# nuitka-project: --noinclude-setuptools-mode=nofollow
# nuitka-project: --noinclude-unittest-mode=nofollow
# nuitka-project: --lto=no
# nuitka-project: --report=build/nuitka/compilation-report.xml

import importlib.util
import os
import sys

if sys.platform == "darwin":
    _spec = importlib.util.spec_from_file_location(
        "PyObjCTools.AppHelper",
        os.path.join(
            os.path.dirname(os.path.abspath(__file__)), "PyObjCTools", "AppHelper.py"
        ),
    )
    if _spec is not None and _spec.loader is not None:
        _mod = importlib.util.module_from_spec(_spec)
        sys.modules["PyObjCTools.AppHelper"] = _mod
        _spec.loader.exec_module(_mod)

from uniclare_client.interfaces.desktop.entry import run

if __name__ == "__main__":
    run()
