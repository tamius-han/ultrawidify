<template>
  <p class="mb-4">Full changelog for older versions <a href="https://github.com/tamius-han/ultrawidify/blob/master/CHANGELOG.md" target="_blank">is available here</a>.</p>

  <p>Changes in version <b>7.3.0</b></p>
  <ul>
    <li>
      Video alignment can be set with keyboard/mouse shortcut
      (<code>Shift + Alt + &lt;mouse movement&gt;</code> for existing users, <code>Shift + &lt;mouse movement&gt;</code> for new users)
    </li>
    <li>There is slightly more flexibility in assigning modifiers for mouse panning and alignment</li>
    <li>Panning now also works when not zoomed in</li>
    <li>Changes in letterbox offset no longer trigger unwanted aspect ratio corrections.</li>
    <li>Aspect ratio changes are no longer applied when crop would be unaffected</li>
    <li>
      As mouse options expanded, <i>Keyboard & mouse</i> section has been split into <i>Keyboard shortcuts</i> and <i>Mouse options</i>,
      which are now grouped under <i>Control options</i> group.
    </li>
    <li>Fixed the problem where 18:9 wasn't being cropped to 18:9</li>
    <li>
      Fixed problem where advanced player detection settings wouldn't save for sites
      that haven't been initialized in site setting storage.
      Updated UI of the advanced player detection settings for the benefit of people
      who see that 'Save' button is disabled and lack the intellect to click the un-disabled 'Save as' button 4 pixels to the left.
    </li>
  </ul>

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
