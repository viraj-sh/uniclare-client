{
  lib,
  python3Packages,
  callPackage,
  wrapGAppsHook3,
  gobject-introspection,
  gtk3,
  webkitgtk_4_1,
  libsoup_3,
  glib-networking,
  gsettings-desktop-schemas,
  adwaita-icon-theme,
  copyDesktopItems,
  makeDesktopItem,
}:

let
  web = callPackage ./web.nix { };

  # nixpkgs pywebview pulls pyside6 + qtpy; strip them for the GTK build
  pywebview-gtk = python3Packages.pywebview.overridePythonAttrs (old: {
    dependencies = lib.filter
      (d: !(builtins.elem (lib.getName d) [ "pyside6" "qtpy" ]))
      old.dependencies;
    pythonRemoveDeps = [ "pyside6" "qtpy" ];
    doCheck = false;
  });

  root = ../../..;
  staticDir = "src/uniclare_client/interfaces/desktop/static";
in
python3Packages.buildPythonApplication {
  pname = "uniclare-client";
  version = "3.1.0";
  pyproject = true;

  src = lib.fileset.toSource {
    inherit root;
    fileset = lib.fileset.unions [
      (root + "/pyproject.toml")
      (root + "/README.md")
      (root + "/LICENSE")
      (root + "/src")
      (root + "/.github/assets/icon.png")
    ];
  };

  postPatch = ''
    # nixpkgs uv-build is 0.10, pyproject wants >=0.11.21
    substituteInPlace pyproject.toml \
      --replace-fail 'uv_build>=0.11.21,<0.12.0' 'uv_build>=0.10.0'

    # drop any locally built static files, use the Nix-built frontend
    rm -rf ${staticDir}
    mkdir -p ${staticDir}
    cp -r ${web}/. ${staticDir}/
    chmod -R u+w ${staticDir}
  '';

  build-system = [ python3Packages.uv-build ];

  dependencies = [
    python3Packages.httpx
    python3Packages.pydantic
    python3Packages.pydantic-settings
    python3Packages.platformdirs
    python3Packages.pygobject3
    pywebview-gtk
  ];

  pythonRelaxDeps = true;

  nativeBuildInputs = [
    wrapGAppsHook3
    gobject-introspection
    copyDesktopItems
  ];

  buildInputs = [
    gtk3
    webkitgtk_4_1
    libsoup_3
    glib-networking
    gsettings-desktop-schemas
    adwaita-icon-theme
  ];

  dontWrapGApps = true;
  makeWrapperArgs = [
    "\${gappsWrapperArgs[@]}"
    "--set" "PYWEBVIEW_GUI" "gtk"
  ];

  desktopItems = [
    (makeDesktopItem {
      name = "uniclare-client";
      desktopName = "Uniclare Client";
      comment = "View data that is hidden on the Uniclare App or Student Portal";
      exec = "unidesk";
      icon = "uniclare-client";
      categories = [ "Utility" ];
      terminal = false;
    })
  ];

  postInstall = ''
    install -Dm644 .github/assets/icon.png $out/share/pixmaps/uniclare-client.png
  '';

  doCheck = false;

  meta = {
    description = "View data that is hidden on the Uniclare App or Student Portal";
    homepage = "https://github.com/viraj-sh/uniclare-client";
    license = lib.licenses.mit;
    mainProgram = "unidesk";
    platforms = lib.platforms.linux;
  };
}
