import os.path
import plistlib

application = defines["app"]  # noqa: F821
appname = os.path.basename(application)


def icon_from_app(app_path):
    plist_path = os.path.join(app_path, "Contents", "Info.plist")
    with open(plist_path, "rb") as f:
        plist = plistlib.load(f)
    icon_name = plist["CFBundleIconFile"]
    icon_root, icon_ext = os.path.splitext(icon_name)
    if not icon_ext:
        icon_ext = ".icns"
    return os.path.join(app_path, "Contents", "Resources", icon_root + icon_ext)


format = "ULFO"
files = [application]
symlinks = {"Applications": "/Applications"}
badge_icon = icon_from_app(application)

background = defines["background"]  # noqa: F821
window_rect = ((100, 100), (640, 400))
default_view = "icon-view"
show_status_bar = False
show_toolbar = False
show_sidebar = False
show_pathbar = False
show_tab_view = False

arrange_by = None
icon_size = 128
text_size = 14
label_pos = "bottom"
icon_locations = {appname: (160, 180), "Applications": (480, 180)}
