{ lib, buildNpmPackage }:

buildNpmPackage {
  pname = "uniclare-client-web";
  version = "3.1.0";

  src = ../../../web;

  npmDepsHash = "sha256-RG5lPvu/b/U3BUmC5oDSucGTIKCVUgUB7WyVkiauvjM=";
  # npmFlags = [ "--legacy-peer-deps" ];   # uncomment only if npm complains about peer deps

  dontNpmBuild = true;

  buildPhase = ''
    runHook preBuild
    npx tsc -b
    npx vite build --mode desktop --outDir "$PWD/dist"
    runHook postBuild
  '';

  installPhase = ''
    runHook preInstall
    cp -r dist $out
    runHook postInstall
  '';
}
