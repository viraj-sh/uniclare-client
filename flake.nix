{
  description = "View data that is hidden on the Uniclare App or Student Portal";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.05";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      packages = forAllSystems (pkgs: rec {
        uniclare-client = pkgs.callPackage ./.github/packaging/nix/package.nix { };
        default = uniclare-client;
      });

      apps = forAllSystems (pkgs: rec {
        default = {
          type = "app";
          program = "${self.packages.${pkgs.system}.default}/bin/unidesk";
        };
      });

      overlays.default = final: _prev: {
        uniclare-client = final.callPackage ./.github/packaging/nix/package.nix { };
      };
    };
}
