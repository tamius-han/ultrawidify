<template>
  <p class="mb-4">Full changelog for older versions <a href="https://github.com/tamius-han/ultrawidify/blob/master/CHANGELOG.md" target="_blank">is available here</a>.</p>

  <p>Changes in version <b class="font-semibold text-primary-400">7.2.3</b>:</p>
  <ul>
    <li>Updated e-mail template for bug reports</li>
    <li>When onUpdate tab opens, the page no longer appears blank</li>
  </ul>

  <p>Changes in version <b class="font-semibold text-primary-400">7.2.2</b>:</p>
  <ul>
    <li>Fix 'cycle ratios' option</li>
    <li>Fix issue with in-player UI not being appropriately hidden</li>
    <li>In keyboard/mouse settings page, hide some of the aspect ratio options behind 'show advanced' toggle</li>
  </ul>

  <p>Changes in version <b class="font-semibold text-primary-400">7.2.1</b>:</p>
  <ul>
    <li>Automatic aspect ratio detection crops now account for letterbox offset</li>
    <li>Removed few scenarios in which subtitle detection would incorrectly trigger aspect ratio reset</li>
    <li>Minor changes to default smooth transition limits</li>
  </ul>

  <p>Changes in version <b class="font-semibold text-primary-400">7.2.0</b>:</p>
  <ul>
    <li>Added smooth transitions when automatic aspect ratio makes small adjustments</li>
    <li>Subtitles should reset aspect ratio only if they're detected outside the currently cropped area</li>
    <li>Crop reset due to subtitle detection should always force `Fit` (contain) cropping mode</li>
    <li>
      Frames are now analyzed even when windowboxing is detected.
      If subtitles are detected, subtitles are handled accordingly.
      If detected aspect ratio implies letterbox/pillarbox has shrunk, aspect ratio is reset.
    </li>
    <li>
      Letterbox detection now verifies whether detection is a legitimate horizontal/vertical edge, and rejects detection if it's not
    </li>
    <li>
      Limited the range of aspect ratios that are considered valid. Everything outside the 0.42-4.2 range is treated as uncertain detection.
      (While numbers are nice and nerd-friendly, they are somewhat rooted in reality. 0.42 is slightly narrower than 9:21 (vertical).
      4.2 is slightly wider than the widest movie ever filmed (Napoleon, 1927; filmed in 4.00:1), though the widest legitimate media I personally
      encountered only clocks in at 3.77:1 (Laibach - The Whistleblowers))
    </li>
  </ul>

  <p>
    <small>P.S. dear Lion Ceccah, it most certainly <i>wouldn't</i> be easier with <a href="https://youtu.be/wYEIv2qhYAI?list=RDwYEIv2qhYAI&t=6547" target="_blank">subtitles</a>. lp & lep pozdrav</small>
  </p>
</template>
<script>
import BrowserDetect from '@src/ext/conf/BrowserDetect';

export default({
  props: [
    'settings'
  ],
  data() {
    return {
      BrowserDetect: BrowserDetect,
      // reminder — webextension-polyfill doesn't seem to work in vue!
      addonVersion: BrowserDetect.firefox ? chrome.runtime.getManifest().version : chrome.runtime.getManifest().version,
      addonSource: BrowserDetect.processEnvVersion,
      mailtoLink: '',
      redditLink: '',
      showEasterEgg: false,
    }
  },
  mounted() {
    this.settings.active.whatsNewChecked = true;
    this.settings.saveWithoutReload({suppressBanner: true});
  }
});
</script>
<style lang="scss" scoped>
.donate {
  margin: 1rem;
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  background-color: #fa6;
  color: #000;
}
</style>
