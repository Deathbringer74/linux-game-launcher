Name:           linux-game-launcher
Version:        1.0.0
Release:        1%{?dist}
Summary:        Native Linux Game Launcher with 10-foot Couch Mode & Multi-Mirror Finder
License:        MIT
URL:            https://github.com/Deathbringer74/linux-game-launcher
Source0:        %{name}-%{version}.tar.gz
BuildArch:      x86_64

BuildRequires:  nodejs >= 18
BuildRequires:  npm

Requires:       gtk3
Requires:       nss
Requires:       alsa-lib
Requires:       unzip
Requires:       p7zip
Requires:       p7zip-plugins
Requires:       curl
Requires:       xdg-utils
Requires:       fuse-libs

Recommends:     retroarch
Recommends:     vulkan-loader
Recommends:     mesa-vulkan-drivers
Recommends:     steam-devices
Recommends:     poppler-utils
Recommends:     mame-tools
Recommends:     gamemode
Recommends:     mangohud
Recommends:     gamescope

%description
Standalone native Linux game launcher supporting 105+ gaming platforms,
10-foot Couch Mode controller UI, Multi-Mirror preservation search, and a
built-in Vanilla-System Dependency, Driver & Console BIOS Readiness Doctor.

%prep
%autosetup

%build
npm ci
npm run build:native

%install
rm -rf %{buildroot}
mkdir -p %{buildroot}/opt/%{name}
mkdir -p %{buildroot}/usr/bin
mkdir -p %{buildroot}/usr/share/applications
mkdir -p %{buildroot}/usr/share/icons/hicolor/scalable/apps

cp -a dist/%{name}/* %{buildroot}/opt/%{name}/
install -m 0644 assets/%{name}.svg %{buildroot}/usr/share/icons/hicolor/scalable/apps/%{name}.svg

cat > %{buildroot}/usr/bin/%{name} <<'EOF'
#!/usr/bin/env bash
exec /opt/linux-game-launcher/linux-game-launcher "$@"
EOF
chmod 0755 %{buildroot}/usr/bin/%{name}

sed "s|@INSTALL_DIR@/launch-linux-game-launcher.sh|/usr/bin/%{name}|g" \
    LinuxGameLauncher.desktop.in > %{buildroot}/usr/share/applications/%{name}.desktop

%files
%license LICENSE
%doc README.md
/opt/%{name}
/usr/bin/%{name}
/usr/share/applications/%{name}.desktop
/usr/share/icons/hicolor/scalable/apps/%{name}.svg

%changelog
* Wed Dec 30 2026 Linux Game Launcher Maintainers - 1.0.0-1
- Initial RPM spec with System & BIOS Readiness Doctor
