<template>
  <div class="flex flex-col relative w-full">
    <h2 class="text-[1.75em]">Automatic Aspect Ratio Detection</h2>
    <p class="text-stone-500">Ultrawidify can attempt to automatically detect aspect ratio of videos playing on the page.</p>
    <p class="text-stone-500">However, autodetection will not work on every website, as some websites make it impossible for autodetection to work.</p>

    <!-- BASIC OPTIONS -->
    <div class="settings-segment">
      <h3 class="text-primary-300 text-[1.25em] mt-4 border-b-1 border-b-stone-700">Basic options</h3>

      <div class="field">
        <div class="label">Enable autodetection?</div>
        <div class="select">
          <select
            :value="settings.active.sites['@global'].enableAard"
            @change="settings.saveWithoutReload"
          >
            <option :value="ExtensionMode.Disabled">
              Disabled by default
            </option>
            <option :value="ExtensionMode.FullScreen">
              Fullscreen only
            </option>
            <option :value="ExtensionMode.Theater">
              Fullscreen and theater mode
            </option>
            <option :value="ExtensionMode.All">
              Always
            </option>
          </select>
        </div>
        <InfoButton>
          This setting can be overriden per site. 'Default crop' option can also override this setting.<br/><br/>
          Autodetection should run without major performance impact on most modern-ish devices. That being said,
          if you use potato-tier hardware (&lt;= 4C4T CPU, &lt;= GTX 1070 equivalent), you might want
          to turn this off.
        </InfoButton>
      </div>

      <div class="field" v-if="settings.active.ui.general.showAdvancedOptions">
        <div class="label">Limit autodetection to:</div>
        <div class="select">
          <select :value="currentAardFrequency" @change="updateAutodetectionLimit($event)">
            <option :value="-1">This option was changed in 'advanced' section</option>
            <option :value="0">Unlimited (max. once per video frame)</option>
            <option :value="10">60/s</option>
            <option :value="25">30/s</option>
            <option :value="50">15/s</option>
            <option :value="500">2/s</option>
            <option :value="1000">Once per second</option>
            <option :value="5000">Once every 5 seconds</option>
          </select>
        </div>
        <InfoButton v-if="isSamplingRateLow" type="warning">
          Autodetection features were designed with sampling rates of more than 15 fps in mind.
          Setting sampling rate too low could result in worse experience when using autodetection
        </InfoButton>
        <InfoButton>
          Autodetection will never run more than once per video frame.<br/><br/>
          Frequent autodetection is necessary if you want want to keep speed/certainty sliders on any option other than the fastest option.
        </InfoButton>
      </div>

      <div class="field">
        <div class="label">Aspect ratio detection speed/certainty</div>
        <div class="flex flex-col gap-0">
          <div class="flex flex-row gap-4">
            <span>Fast</span>
            <input type="range" min="1" max="10"
              v-model="settings.active.aard.stability.arSampleCount"
              @change="settings.saveWithoutReload"
            />
            <span>Certain</span>
          </div>
          <div class="text-[0.8rem] text-stone-500">
            Require same aspect ratio on {{ settings.active.aard.stability.arSampleCount }} consecutive scans before taking action
          </div>
        </div>
      </div>
    </div>

    <!-- SUBTITLE HANDLING -->
    <div class="settings-segment">
      <h3 class="text-primary-300 text-[1.25em] mt-4 border-b-1 border-b-stone-700">Subtitle handling</h3>
      <div class="field">
        <div class="label">Subtitle handling strategy:</div>
        <div class="select">
          <select v-model="aardSettings.subtitles.subtitleCropMode" @change="settings.saveWithoutReload">
            <option :value="AardSubtitleCropMode.ResetAR">Do not crop while subtitles are on screen</option>
            <option :value="AardSubtitleCropMode.ResetAndDisable">Stop autodetection if subtitles are detected</option>
            <option :value="AardSubtitleCropMode.IgnoreSubtitles">Ignore subtitles</option>
          </select>
        </div>
      </div>

      <div v-if="aardSettings.subtitles.subtitleCropMode === AardSubtitleCropMode.ResetAR" class="field">
        <div class="label">Wait before resuming detection:</div>
        <div class="range-input">
          <input
            type="range"
            :value="Math.log(aardSettings.subtitles.resumeAfter / 10)"
            @change="setSubtitleTimeout($event.target.value, 10)"
            min="2.3"
            max="9.3"
            step="0.01"
          />
          <input
            :value="aardSettings.subtitles.resumeAfter / 1000"
            @change="setSubtitleTimeout($event.target.value, 1000)"
            class="input"
            type="text"
          >
          <div class="unit">s</div>
        </div>
      </div>

      <div class="field">
        <div class="label">
          Subtitle detection speed/certainty
        </div>
        <div class="flex flex-col gap-0">
          <div class="flex flex-row gap-4">
            <span>Fast</span>
            <input type="range" min="2" max="8"
              v-model="settings.active.aard.subtitles.stability.confirmationScans"
              @change="settings.saveWithoutReload"
            />
            <span>Certain</span>
          </div>
          <div class="text-[0.8rem] text-stone-500">
            Require subtitles to be detected for {{ settings.active.aard.subtitles.stability.confirmationScans }} consecutive scans before taking action
          </div>
        </div>
      </div>
    </div>

    <!-- SMOOTH TRANSITIONS -->
    <div class="settings-segment">
      <h3 class="text-primary-300 text-[1.25em] mt-4 border-b-1 border-b-stone-700">Smooth transitions</h3>

      <div class="field" >
        <div class="label">
          <input type="checkbox" v-model="transitionSettings.enabled" @change="settings.saveWithoutReload()">
        </div>
        <div class="text-left">Enable smooth transitions</div>
      </div>

      <div class="field" v-if="settings.active.ui.general.showAdvancedOptions">
        <div class="label">
          <input type="checkbox" v-model="transitionSettings.microCorrections.enabled" :disabled="!transitionSettings.enabled" @change="settings.saveWithoutReload()">
        </div>
        <div class="text-left">Enable smooth transitions for negligible aspect ratio changes</div>
      </div>

      <div v-if="settings?.active?.ui?.general?.showAdvancedOptions" class="field" >
        <div class="label">When letterbox changes by less than:</div>
        <div class="range-input">
          <input type="text" :value="aardSettings.transitions.microCorrections.maxDelta" :disabled="!transitionSettings.enabled || !transitionSettings.microCorrections.enabled" @change="setNumericSetting(aardSettings, 'allowedArVariance', $event)">
          <div class="unit">lines</div>
        </div>
        <InfoButton>
          This refers combined thickness of both sides of the letterbox (or pillarbox) on the autodetection canvas.<br/><br/>
          By default, autodetection canvas is 640x480px big.
        </InfoButton>
      </div>

      <div class="field" v-if="settings.active.ui.general.showAdvancedOptions">
        <div class="label">When aspect ratio stays the same for:</div>
        <div class="range-input">
          <input type="text" :value="transitionSettings.microCorrections.stableFor" :disabled="!transitionSettings.enabled || !transitionSettings.microCorrections.enabled" @change="setNumericSetting(transitionSettings.microCorrections, 'stableFor', $event)">
          <div class="unit">ms</div>
        </div>
      </div>

      <div class="field" v-if="settings.active.ui.general.showAdvancedOptions">
        <div class="label">Transition time:</div>
        <div class="range-input">
          <input type="text" :value="transitionSettings.microCorrections.transitionTime" :disabled="!transitionSettings.enabled || !transitionSettings.microCorrections.enabled" @change="setNumericSetting(transitionSettings.microCorrections, 'transitionTime', $event)">
          <div class="unit">ms</div>
        </div>
      </div>


      <div class="field" >
        <div class="label">
          <input type="checkbox" v-model="transitionSettings.smallCorrections.enabled" :disabled="!transitionSettings.enabled" @change="settings.saveWithoutReload()">
        </div>
        <div class="text-left">Enable smooth transitions on small changes</div>
      </div>

      <div class="field" v-if="settings.active.ui.general.showAdvancedOptions">
        <div class="label">When letterbox changes by less than:</div>
        <div class="range-input">
          <input type="text" :value="transitionSettings.smallCorrections.maxDelta" :disabled="!transitionSettings.enabled || !transitionSettings.smallCorrections.enabled" @change="setNumericSetting(transitionSettings.smallCorrections, 'maxDelta', $event)">
          <div class="unit">lines</div>
        </div>
        <InfoButton>
          This refers combined thickness of both sides of the letterbox (or pillarbox) on the autodetection canvas.<br/><br/>
          By default, autodetection canvas is 640x480px big.
        </InfoButton>
      </div>

      <div v-if="settings?.active?.ui?.general?.showAdvancedOptions" class="field">
        <div class="label">Transition time:</div>
        <div class="range-input">
          <input type="text" :value="transitionSettings.smallCorrections.transitionTime" :disabled="!transitionSettings.enabled || !transitionSettings.smallCorrections.enabled" @change="setNumericSetting(transitionSettings.smallCorrections, 'transitionTime', $event)">
          <div class="unit">ms</div>
        </div>
      </div>

    </div>

    <!-- EARLY STOP -->
    <div class="settings-segment" v-if="settings.active.ui.general.showAdvancedOptions">
      <h3 class="text-primary-300 text-[1.25em] mt-4 border-b-1 border-b-stone-700">Early stop</h3>
      <div class="field">
        <div class="label">Stop autodetection after first detection:</div>
        <div class="select">
          <select v-model="aardSettings.autoDisable.onFirstChange" @change="settings.saveWithoutReload">
            <option :value="true">Yes</option>
            <option :value="false">No</option>
          </select>
        </div>
      </div>

      <div class="field" :class="{disabled: aardSettings.autoDisable.onFirstChange}">
        <div class="label">Stop autodetection if aspect ratio doesn't change for some time:</div>
        <div class="select">
          <select v-model="aardSettings.autoDisable.ifNotChanged" @change="settings.saveWithoutReload">
            <option :value="true">Yes</option>
            <option :value="false">No</option>
          </select>
        </div>
      </div>

      <div v-if="aardSettings.autoDisable.ifNotChanged" class="field">
        <div class="label">Stop autodetection if aspect ratio doesn't change for:</div>
        <div class="range-input">
          <input
            type="range"
            :value="Math.log(aardSettings.autoDisable.ifNotChangedTimeout / 10)"
            @change="setAutoDisableTimeout($event.target.value, 10)"
            min="2.3"
            max="9.3"
            step="0.01"
          />
          <input
            :value="aardSettings.autoDisable.ifNotChangedTimeout / 1000"
            @change="setAutoDisableTimeout($event.target.value, 1000)"
            class="input"
            type="text"
          >
          <div class="unit">s</div>
        </div>
      </div>
    </div>


    <div class="settings-segment" v-if="settings.active.ui.general.showAdvancedOptions">
      <h3 class="text-primary-300 text-[1.25em] mt-4 border-b-1 border-b-stone-700">Advanced options</h3>
      <div class="field">
        <div class="label">Maximum allowed vertical video misalignment:</div>
        <div class="input">
          <input v-model="aardSettings.limits.maxLetterboxOffset" />
        </div>
        <InfoButton>
          Ultrawidify detects letterbox only if video is vertically centered. Some people are bad at vertically
          centering the content, though. This is how off-center the video can be before autodetection will
          refuse to crop it (number of lines on sampling canvas).
        </InfoButton>
      </div>

      <div class="field">
        <div class="label">Autodetection frequency (time between samples)</div>
        <div class="range-input">
          <input
            type="range"
            :value="Math.log(aardSettings.timers.playing)"
            @change="setArCheckFrequency($event.target.value)"
            min="1"
            max="9.3"
            step="0.01"
          />
          <input
            v-model="aardSettings.timers.playing"
            @change="setArCheckFrequency($event.target.value)"
            class="input"
            type="text"
          >
          <div class="unit">ms</div>
        </div>
      </div>

      <div class="field">
        <div class="label">Reduced autodetection frequency</div>
        <div class="range-input">
          <input
            type="range"
            :value="Math.log(aardSettings.timers.playingReduced)"
            @change="setArCheckFrequency($event.target.value, 'playingReduced')"
            min="1"
            max="9.3"
            step="0.01"
          />
          <input
            v-model="aardSettings.timers.playingReduced"
            @change="setArCheckFrequency($event.target.value, 'playingReduced')"
            class="input"
            type="text"
          >
          <div class="unit">ms</div>
        </div>
      </div>

      <div class="field">
        <div class="label">Poll for aspect ratio changes in background tabs:</div>
        <div class="select">
          <select v-model="aardSettings.polling.runInBackgroundTabs" @change="settings.saveWithoutReload">
            <option :value="AardPollingOptions.No">Never</option>
            <option :value="AardPollingOptions.Reduced">Use reduced polling rate</option>
            <option :value="AardPollingOptions.Full">Use normal polling rate</option>
          </select>
        </div>
      </div>
      <div v-if="aardSettings.polling.runInBackgroundTabs === AardPollingOptions.Full" class="hint warn">
        Using normal polling rate in background tabs is NOT recommended.
      </div>

      <div class="field">
        <div class="label">Poll for aspect ratio changes in small players:</div>
        <div class="select">
          <select v-model="aardSettings.polling.runOnSmallVideos" @change="settings.saveWithoutReload">
            <option :value="AardPollingOptions.No">Never</option>
            <option :value="AardPollingOptions.Reduced">Use reduced polling rate</option>
            <option :value="AardPollingOptions.Full">Use normal polling rate</option>
          </select>
        </div>
      </div>
      <div v-if="aardSettings.polling.runOnSmallVideos === AardPollingOptions.Full" class="hint warn">
        Using normal polling rate on small videos is NOT recommended.
      </div>


      <div class="field">
        <div class="label">Autodetection canvas type:</div>
        <div class="select">
          <select v-model="aardSettings.aardType" @change="settings.saveWithoutReload">
            <option value="auto">Automatic</option>
            <option value="webgl">WebGL only</option>
            <option value="legacy">Legacy / fallback</option>
          </select>
        </div>
      </div>
    </div>


    <div v-if="settings.active.ui.devMode" class="settings-segment w-full">
      <h3 class="text-primary-300 text-[1.25em] mt-4 border-b-1 border-b-stone-700">Debug options</h3>
      <div class="flex flex-row w-full gap-2 pt-2">
        <div class="grow flex flex-col gap-2">
          <div>
            <button v-if="eventBus" @click="eventBus?.send('aard-enable-debug', true)">Show debug overlay</button>
          </div>
          <div class="field">
            <div class="label">Show debug overlay on startup</div>
            <div class="checkbox">
              <input
                type="checkbox"
                v-model="settings.active.ui.dev.aardDebugOverlay.showOnStartup"
                @change="settings.saveWithoutReload"
              >
            </div>
          </div>
        </div>
        <div class="grow">
          <JsonEditor
            v-model="settingsJson"
          >
          </JsonEditor>
          <button @click="saveDebugUiSettings">Save debug UI settings</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import BrowserDetect from '@src/ext/conf/BrowserDetect';
import {AardPollingOptions} from '@src/ext/module/aard/enums/aard-polling-options.enum';
import {AardSubtitleCropMode} from '@src/ext/module/aard/enums/aard-subtitle-crop-mode.enum';
import { defineAsyncComponent, defineComponent } from 'vue';
import ExtensionMode from '@src/common/enums/ExtensionMode.enum';
import InfoButton from '@components/common/InfoButton.vue';

export default defineComponent({
  components: {
    InfoButton,
    JsonEditor: defineAsyncComponent(() => import('@components/common/JsonEditor.vue'))
  },
  mixins: [
  ],
  props: [
    'settings',
    'frame',
    'eventBus',
    'site'
  ],
  data() {
    return {
      exec: null,
      performanceData: {},
      graphRefreshInterval: undefined,
      settingsJson: {},

      // enums n stuff
      ExtensionMode,
      AardPollingOptions,
      AardSubtitleCropMode
    }
  },
  computed: {
    // matches one of the dropdown options, or -1 if the value was set elsewhere
    currentAardFrequency(): number {
      const known = [0, 10, 25, 50, 500, 1000, 5000];
      const current = this.settings.active.aard.timers.playing;
      return known.includes(current) ? current : -1;
    },
    isSamplingRateLow() {
      // timers.playing is the minimum time between two scans (ms); 0 means 'every frame'
      return this.settings.active.aard.timers.playing > 1000 / 15;
    },
    transitionSettings() {
      return this.settings.active.aard.transitions;
    },
    aardSettings() {
      return this.settings.active.aard.useLegacy ? this.settings.active.aardLegacy : this.settings.active.aard;
    }
  },
  created() {
    this.eventBus?.subscribe(
      'uw-config-broadcast',
      {
        source: this,
        function: (config) => this.handleConfigBroadcast(config)
      }
    );
  },
  mounted() {
    this.eventBus?.send('get-aard-timing');
    // this.graphRefreshInterval = setInterval(() => this.eventBus.sendToTunnel('get-aard-timing'), 500);
    this.resetSettingsEditor();
  },
  destroyed() {
    this.eventBus?.unsubscribeAll(this);
    clearInterval(this.graphRefreshInterval);
  },
  methods: {
    async openOptionsPage() {
      BrowserDetect.runtime.openOptionsPage();
    },
    setArCheckFrequency(event, timer) {
      this.aardSettings.timers[timer ?? 'playing'] = Math.floor(Math.pow(Math.E, event));
      this.settings.saveWithoutReload();
    },
    setAutoDisableTimeout(event, multiplier) {
      this.aardSettings.autoDisable.ifNotChangedTimeout = Math.floor(Math.pow(Math.E, event)) * multiplier;
      this.settings.saveWithoutReload();
    },
    setSubtitleTimeout(event, multiplier) {
      this.aardSettings.subtitles.resumeAfter = Math.floor(Math.pow(Math.E, event)) * multiplier;
      this.settings.saveWithoutReload();
    },
    setNumericSetting(target, key, event) {
      const value = Number(event.target.value.trim());
      if (isNaN(value)) {
        return;
      }
      target[key] = value;
      this.settings.saveWithoutReload();
    },
    refreshGraph() {
       this.eventBus.send('get-aard-timing');
    },
    handleConfigBroadcast(data) {
      if (data.type === 'aard-performance-data') {
        this.performanceData = data.performanceData;
        this.$nextTick( () => this.$forceUpdate() );
      }
    },
    resetSettingsEditor() {
      this.settingsJson = JSON.parse(JSON.stringify(this.settings?.active.ui.dev.aardDebugOverlay ?? {}));
    },
    saveDebugUiSettings() {
      this.settings.active.ui.dev.aardDebugOverlay = JSON.parse(JSON.stringify(this.settingsJson));
      this.settings.saveWithoutReload();
    },
    aardLegacyModeChanged() {
      this.settings.save();
    },
    updateAutodetectionLimit(event: Event) {
      const target = event.target as HTMLSelectElement;
      const v = Number(target.value);
      if (isNaN(v) || v < 0) {
        return;
      }
      this.settings.active.aard.timers.playing = v;
      this.settings.saveWithoutReload();
    },
  },

});
</script>

<style lang="postcss" scoped module>
.performance-graph-container {
  position: relative;

  width: 100%;
  height: 8rem;
  padding: 1rem;

  .performance-graph {
    border: 1px solid #fa6;

    position: absolute;
    left: 0;
    top: 0;

    width: 100%;
    height: 100%;

    /* graph is 100 ms wide */
    .time-budget {
      height: 100%;
      display: inline-block;
      position: relative;

      box-sizing: border-box;

      z-index: 100;

      &.hz144 {
        width: 6.9%;
      }
      &.hz120 {
        width: 1.39%;
      }
      &.hz60 {
        width: 8.33%;
        border-right: 2px solid rgb(96, 96, 227);
        &::after {
          content: '60fps';
          position: absolute;
          top: 0;
          right: -2px;

          border-right: 2px solid rgb(96, 96, 227);

          transform: translateY(-100%);

          font-size: 0.6rem;
          padding-right: 0.25rem;
          text-transform: small-caps;
        }
      }
      &.hz30 {
        width: 16.67%;
        border-right: 2px solid #fb772a;

        &::after {
          content: '30fps';
          position: absolute;
          top: 0;
          right: -2px;

          border-right: 2px solid #fb772a;

          transform: translateY(-100%);

          font-size: 0.6rem;
          padding-right: 0.25rem;
          text-transform: small-caps;
        }
      }
      &.hz24 {
        width: 8.33%;
      }
    }


    .bar-container {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      padding-top: 0.5rem;
      padding-bottom: 0.5rem;

      > div {
        height: 2.5rem;
      }

      .stats {
        background-color: rgba(0, 0, 0, 0.544);
        font-size: 0.75rem;
        font-family: 'Overpass Mono';
        z-index: 11010;

        span {
          font-size: 0.75rem;
          z-index: 11011;

          &::before {
            content: '';
            display: inline-block;
            width: 0.75rem;
            height: 0.75rem;
            margin-top: 0.25rem;
            margin-right: 0.5rem;
          }

          &.draw::before {
            background-color: #fb772a;
          }
          &.draw-blackframe::before {
            background-color: #e70c0c;
          }
          &.processing::before {
            background-color: rgb(176, 167, 239);
          }
        }
      }

      .bar {
        width: 100%;
        height: 0.69rem;
        background-color: #000;

        overflow: hidden;
        * {
          display: inline-block;
          height: 100%;
        }

        .draw {
          background-color: #fb772a;
        }
        .draw-blackframe {
          background-color: #e70c0c;
        }
        .processing {
          background-color: rgb(176, 167, 239);
        }
      }
    }
  }
}
</style>
