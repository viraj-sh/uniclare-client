{ pkgs ? import <nixpkgs> { } }:

let
  lib = pkgs.lib;

  pywebview-gtk = pkgs.python3Packages.pywebview.overridePythonAttrs (old: {
    dependencies = lib.filter
      (d: !(builtins.elem (lib.getName d) [ "pyside6" "qtpy" ]))
      old.dependencies;
    pythonRemoveDeps = [ "pyside6" "qtpy" ];
    doCheck = false;
  });

  python = pkgs.python3.withPackages (ps: [
    pywebview-gtk
    ps.pygobject3
    ps.httpx
    ps.pydantic
    ps.pydantic-settings
    ps.platformdirs
    # add if entry.py imports them: ps.fastapi ps.uvicorn
  ]);

  typelibs = with pkgs; [
    gtk3
    webkitgtk_4_1
    libsoup_3
    glib
    gdk-pixbuf
    pango
    cairo
    atk
    harfbuzz
    gobject-introspection
  ];

  unidesk-gtk = pkgs.writeShellScriptBin "unidesk-gtk" ''
    exec python -c "from uniclare_client.interfaces.desktop.entry import run; run()" "$@"
  '';
in
pkgs.mkShell {
  packages = [ python unidesk-gtk ];

  GI_TYPELIB_PATH =
    lib.makeSearchPathOutput "out" "lib/girepository-1.0" typelibs
    + ":" + lib.makeSearchPathOutput "lib" "lib/girepository-1.0" typelibs;

  GIO_EXTRA_MODULES = "${pkgs.glib-networking}/lib/gio/modules";

  LD_LIBRARY_PATH = lib.makeLibraryPath (with pkgs; [ libGL libglvnd libgbm libdrm wayland libxkbcommon ])
    + ":/run/opengl-driver/lib";

  SSL_CERT_FILE = "${pkgs.cacert}/etc/ssl/certs/ca-bundle.crt";
  PYWEBVIEW_GUI = "gtk";

  shellHook = ''
    export PYTHONPATH="$PWD/src:$PYTHONPATH"
    export XDG_DATA_DIRS="${pkgs.gsettings-desktop-schemas}/share/gsettings-schemas/${pkgs.gsettings-desktop-schemas.name}:${pkgs.gtk3}/share/gsettings-schemas/${pkgs.gtk3.name}:${pkgs.adwaita-icon-theme}/share:$XDG_DATA_DIRS"
  '';
}
