# Ultrawidify — aspect ratio fixer for youtube and netflix

## TL;DR: I'm just looking for the install links, thanks

[Firefox](https://addons.mozilla.org/en/firefox/addon/ultrawidify/), [Chrome](https://chrome.google.com/webstore/detail/ultrawidify/dndehlekllfkaijdlokmmicgnlanfjbi), [Edge](https://microsoftedge.microsoft.com/addons/detail/ultrawidify/lmpgpgechmkkkehkihpiddbcbgibokbi). 

If there are versions that need testing, they'll appear in [releases](https://github.com/tamius-han/ultrawidify/releases) tab with `-dev` (super WIP), `-beta` (getting close) or `-rc` (feature-complete, but needs testing/bugfixes).

The [Bi-daily Beggathon](https://www.paypal.me/tamius), here on ~~~VCPR~~my github.

## Bit more proper introduction

If you own an ultrawide monitor, you have probably noticed that sometimes videos aren't encoded properly — they feature black bars on all four sides. This could happen because someone was incompetent (note: as far as youtube is concerned, improperly rendered videos might be due to youtube's implementation of certain new features). The extension kinda fixes that by doing this:

![Demo](img-demo/example-httyd2.png "Should these black bars be here? No [...] But an ultrawide user never forgets.")

### Known issues

* Everything reported in [issues](https://github.com/tamius-han/ultrawidify/issues)

### Limitations

* Autodetection cannot work sites with DRM or cross-origin content, due to browser limitations
* Unclear how extension handles sites with more than one video per page.

### Features

* **Automatic aspect ratio detection** — Autodetection sensitivity can be adjusted in extension settings. Doesn't work on DRM-protected or cross-origin content.
* **Manual crop** — crops fake black bars that are embedded in the video.
* **Zoom to fill** — can crop a little bit more than that.
* **Stretch video** — if you use this, we can't be friends. 'Basic' stretches basically, hybrid stretches after crop. `To 4:3` and `To 16:9` are exception to "we can't be friends" and are legacy options from back when encoding 4:3 videos as 16:9 stretched (and vice-versa) was a little bit common.
* **Align video** — allows you to align videos to video player edge rather than center.
* **Free-form zoom and pan** — zooming mode that doesn't stop at set aspect ratios. Video panning is activated by holding `shift` while moving mouse over the video player by default.
* **Keyboard shortcuts** — there's limited selection of keyboard shortcuts by default. You can add more in the settings.đ
* **Per site settings** — you can set default crop, stretch, and to what extent extension runs on per-site basis.

### Officially supported sites

* Youtube
* Twitch

### Other sites

Other sites should work, but are not being actively tested. If extension doesn't work on a given site:

* open settings (use in-player to open settings, or use `popup` → `open settings window` → `open settings in page`.
* Select `Video player options` and use the UI to pick the player element.
* If it works, please consider sharing. Go to settings -> Import & Export -> partial export. Unselect all sites. Then only check the URLs related to the website you just fixed, save the file, open a github issue and attach the settings file.

### Installing this extension

You can download this extension from the relevant extension stores:

* [Firefox](https://addons.mozilla.org/en/firefox/addon/ultrawidify/)
* [Chrome](https://chrome.google.com/webstore/detail/ultrawidify/dndehlekllfkaijdlokmmicgnlanfjbi)
* [Edge](https://microsoftedge.microsoft.com/addons/detail/ultrawidify/lmpgpgechmkkkehkihpiddbcbgibokbi)

Other browsers are not officially supported. If you're using a different Chromium-based browser, you can try installing the addon from the Chrome Web Store. Theoretically, it should work — but no promises.

### Dev/testing builds

* Dev builds can be downloaded [from release section](https://github.com/tamius-han/ultrawidify/releases) as an unpacked extension that can
only be installed temporarily.

Dev and testing releases will usually end in:

* `-dev` (super WIP)
* `-beta` (getting close, feedback welcom)
* `-rc` (feature-complete, but needs testing/bugfixes)

# Beggathon (donations)

If you want to support this project, please consider a donation. Working on this extension takes time, money, coffee and motivation. Sometimes also [a very precise amount of alco](https://xkcd.com/323/).

You can make a donation [via Paypal](https://www.paypal.me/tamius).

**Any donation — no matter how big or small — is well appreciated. Thanks.**


# Changelog

see changelog.md

todo: add link to changelog.md here
