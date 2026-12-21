<template>
  <div>
    <!-- Enable extension -->
    <div class="field">
      <div class="label">
        Enable <span class="color-emphasis">extension</span>
        <span class="sub-label"><br/>under the following conditions:</span>
      </div>
      <div class="select">
        <select
          :value="simpleExtensionSettings.enable"
          @click="setExtensionMode('enable', $event)"
        >
          <option
            v-if="simpleExtensionSettings.enable === 'invalid'"
            :value="undefined"
          >
            (Site uses advanced settings)
          </option>
          <template v-if="isDefaultConfiguration">
            <option :value="ExtensionMode.Disabled">
              Disabled by default
            </option>
          </template>
          <template v-else>
            <option :value="ExtensionMode.Default">
              Use default ({{simpleDefaultSettings.enable}})
            </option>
            <option :value="ExtensionMode.Disabled">
              Never
            </option>
          </template>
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
    </div>

    <!-- The rest of the menu is disabled when extension is disabled -->
    <div :class="{disabled: simpleEffectiveSettings.enable === 'disabled' && !isDefaultConfiguration}">
      <!-- Enable AARD -->
      <div class="field">
        <div class="label">
          Enable <span class="color-emphasis">automatic aspect ratio detection</span>
          <span class="sub-label"><br/>under the following conditions:</span>
        </div>
        <div class="select">
          <select
            :value="simpleExtensionSettings.enableAard"
            @click="setExtensionMode('enableAard', $event)"
          >
            <option
              v-if="simpleExtensionSettings.enable === 'complex'"
              value="complex"
            >
              (Site uses advanced settings)
            </option>
            <template v-if="isDefaultConfiguration">
              <option :value="ExtensionMode.Disabled">
                Disabled by default
              </option>
            </template>
            <template v-else>
              <option :value="ExtensionMode.Default">
                Use default ({{simpleDefaultSettings.enableAard}})
              </option>
              <option :value="ExtensionMode.Disabled">
                Never
              </option>
            </template>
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
      </div>

      <!-- Enable keyboard -->
      <div class="field">
        <div class="label">
          Enable <span class="color-emphasis">keyboard shortcuts</span>
          <span class="sub-label"><br/>under the following conditions:</span>
        </div>
        <div class="select">
          <select
            :value="simpleExtensionSettings.enableKeyboard"
            @click="setExtensionMode('enableKeyboard', $event)"
          >
            <template v-if="isDefaultConfiguration">
              <option :value="InputHandlingMode.Disabled">
                Disabled by default
              </option>
            </template>
            <template v-else>
              <option :value="InputHandlingMode.Default">
                Use default ({{simpleDefaultSettings.enableKeyboard}})
              </option>
              <option :value="InputHandlingMode.Disabled">
                Disable keyboard shortcut
              </option>
            </template>
            <option :value="InputHandlingMode.Enabled">
              Enable keyboard shortcuts
            </option>
          </select>
        </div>
      </div>

      <!-- Enable UI -->
      <div class="field">
        <div class="label">
          Enable <span class="color-emphasis">in-player controls</span>
          <span class="sub-label"><br/>under the following conditions:</span>
        </div>
        <div class="select">
          <select
            :value="simpleExtensionSettings.enableUI"
            @click="setExtensionMode('enableUI', $event)"
          >
            <template v-if="isDefaultConfiguration">
              <option :value="ExtensionMode.Disabled">
                Disabled by default
              </option>
            </template>
            <template v-else>
              <option :value="ExtensionMode.Default">
                Use default ({{simpleDefaultSettings.enableUI}})
              </option>
              <option :value="ExtensionMode.Disabled">
                Never
              </option>
            </template>
            <option :value="ExtensionMode.FullScreen">
              Fullscreen only
            </option>
            <option :value="ExtensionMode.Theater">
              Fullscreen and theater
            </option>
            <option :value="ExtensionMode.Theater">
              Where possible
            </option>
          </select>
        </div>
      </div>

      <!-- Use for embedded content -->
      <div class="field" v-if="settings?.active?.ui?.general?.showAdvancedOptions">
        <div class="label">
          Use these settings for <span class="color-emphasis">embedded content</span>?
          <!-- <span class="sub-label"><br/>under the following conditions:</span> -->
        </div>
        <div class="select">
          <select
            :value="simpleExtensionSettings.applyToEmbeddedContent"
            @click="setSiteOption('applyToEmbeddedContent', $event)"
          >
            <option :value="EmbeddedContentSettingsOverridePolicy.Default">
              Use default ({{simpleDefaultSettings.applyToEmbeddedContent}})
            </option>
            <option :value="EmbeddedContentSettingsOverridePolicy.Always">
              Always(-ish)
            </option>
            <option :value="EmbeddedContentSettingsOverridePolicy.UseAsDefault">
              When no settings exist for embedded content
            </option>
            <option :value="EmbeddedContentSettingsOverridePolicy.Never">
              Never
            </option>
          </select>
        </div>
      </div>

      <div class="field" v-if="settings?.active?.ui?.general?.showAdvancedOptions">
        <div class="label">
          Force these settings <span class="color-emphasis">when embedded</span>?
          <!-- <span class="sub-label"><br/>under the following conditions:</span> -->
        </div>
        <div class="select">
          <select
            :value="simpleExtensionSettings.overrideWhenEmbedded"
            @click="setSiteOption('overrideWhenEmbedded', $event)"
          >
            <option :value="EmbeddedContentSettingsOverridePolicy.Default">
              Use default ({{simpleDefaultSettings.overrideWhenEmbedded}})
            </option>
            <option :value="EmbeddedContentSettingsOverridePolicy.Always">
              Yes
            </option>
            <option :value="EmbeddedContentSettingsOverridePolicy.Never">
              No
            </option>
          </select>
        </div>
      </div>

      <!-- Default crop -->
      <div class="field">
        <div class="label">Default crop:</div>
        <div class="select grow shrink flex flex-row">
          <select
            :value="siteDefaultCrop"
            @change="setOption('defaults.crop', $event)"
          >
            <option
              v-if="!isDefaultConfiguration"
              :value="JSON.stringify({type: AspectRatioType.Default})"
            >
              Use default ({{getDefaultCrop(siteSettings.defaultSettings.defaults.crop)}})
            </option>
            <option
              :value="JSON.stringify({type: AspectRatioType.Automatic})"
            >
              Automatic
            </option>
            <option
              :value="JSON.stringify({type: AspectRatioType.Reset})"
            >
              Initial/reset
            </option>
            <template
              v-for="(command, index) of settings?.active.commands?.crop?.filter(
                x => x.arguments.variant === undefined
                  && (
                    x.arguments.type === AspectRatioType.Cover
                    || x.arguments.type == AspectRatioType.FitWidth
                    || x.arguments.type == AspectRatioType.FitHeight
                  )
              )"
              :key="index"
            >
              <option
                :value="JSON.stringify(command.arguments)"
              >
                {{command.label}}
              </option>
            </template>
            <template
              v-for="(command, index) of settings?.active.commands?.crop?.filter(x => x.arguments.type == AspectRatioType.Fixed && x.arguments.variant === undefined).sort((a, b) => b.arguments.ratio - a.arguments.ratio)"
              :key="index"
            >
              <option
                :value="JSON.stringify(command.arguments)"
              >
                {{command.label}}
              </option>
            </template>
          </select>
        </div>
      </div>
      <div class="hint">If set to automatic, automatic aspect ratio detection will only take effect according to 'enable automatic aspect ratio detection' option.</div>

      <div class="field" :class="{ 'disabled': siteSettings.data.defaults.crop.type !== AspectRatioType.Automatic }">
        <div class="label">Crop fit (automatic):</div>
        <div class="select">
          <select
            :value="siteDefaultCropFitAard"
            @change="setOption('defaults.cropFitAard', $event)"
          >
              <option :value="ArVariant.Default" v-if="siteSettings.site !== '@global'">
                Default (<template v-if="siteSettings">
                  <template v-if="siteSettings.defaultSettings.defaults.cropFitAard === ArVariant.FitVideo">Fit video</template>
                  <template v-else-if="siteSettings.defaultSettings.defaults.cropFitAard === ArVariant.FillFrame">Fill frame</template>
                  <template v-else-if="siteSettings.defaultSettings.defaults.cropFitAard === ArVariant.None">Unconstrained</template>
                </template>)
              </option>
              <option :value="ArVariant.FitVideo">Fit video</option>
              <option :value="ArVariant.FillFrame">Fill frame</option>
              <option :value="ArVariant.None">Unconstrained</option>
          </select>
        </div>
      </div>

      <div class="field">
        <div class="label">Crop fit:</div>
        <div class="select">
           <select
            :value="siteDefaultCropFit"
            @change="setOption('defaults.cropFit', $event)"
          >
            <option :value="ArVariant.Default" v-if="siteSettings.site !== '@global'">
              Default (<template v-if="siteSettings">
                <template v-if="siteSettings.defaultSettings.defaults.cropFit === ArVariant.FitVideo">Fit video</template>
                <template v-else-if="siteSettings.defaultSettings.defaults.cropFit === ArVariant.FillFrame">Fill frame</template>
                <template v-else-if="siteSettings.defaultSettings.defaults.cropFit === ArVariant.None">Unconstrained</template>
              </template>)
            </option>
            <option :value="ArVariant.FitVideo">Fit video</option>
            <option :value="ArVariant.FillFrame">Fill frame</option>
            <option :value="ArVariant.None">Unconstrained</option>
          </select>
        </div>
      </div>

      <!-- Default stretch -->
      <div class="field">
        <div class="label">Default stretch:</div>
        <div class="select">
          <select
            v-model="siteDefaultStretch"
            @change="setOption('defaults.stretch', $event)"
          >
            <option
              v-if="!isDefaultConfiguration"
              :value="JSON.stringify(StretchType.Default)"
            >
              Use default ({{getCommandValue(settings?.active.commands.stretch, siteSettings.defaultSettings.defaults.stretch)}})
            </option>
            <option
              v-for="(command, index) of settings?.active.commands.stretch"
              :key="index"
              :value="JSON.stringify(command.arguments)"
            >
              {{command.label}}
            </option>
          </select>
        </div>
      </div>

      <!-- Default alignment -->
      <div class="field" v-if="settings?.active?.ui?.general?.showAdvancedOptions">
        <div class="label">Default alignment:</div>
        <div class="select">
          <select
            v-model="siteDefaultAlignment"
            @change="setOption('defaults.alignment', $event)"
          >
            <option
              v-if="!isDefaultConfiguration"
              :value="JSON.stringify({x: VideoAlignmentType.Default, y: VideoAlignmentType.Default})"
            >
              Use default ({{getAlignmentLabel(siteSettings.defaultSettings.defaults.alignment)}})
            </option>
            <option
              v-for="(command, index) of alignmentOptions"
              :key="index"
              :value="JSON.stringify(command.arguments)"
            >
              {{command.label}}
            </option>
          </select>
        </div>
      </div>

      <!-- Crop, et. al. Persistence -->
      <div class="field">
        <div class="label">Persist crop, stretch, and alignment between videos</div>
        <div class="select">
          <select
            :value="siteDefaultCropPersistence"
            @change="setOption('persistCSA', $event)"
          >
            <option
              v-if="!isDefaultConfiguration"
              :value="CropModePersistence.Default"
            >
              Use default ({{defaultPersistenceLabel}})
            </option>
            <option :value="CropModePersistence.Disabled">Disabled</option>
            <option :value="CropModePersistence.UntilPageReload">Until page reload</option>
            <option :value="CropModePersistence.CurrentSession">Current session</option>
            <option :value="CropModePersistence.Forever">Always persist</option>
          </select>
        </div>
      </div>
    </div>

    <div v-if="visibleSegments?.advancedPlayerSettings" class="mt-4">
      <h4 class="mt-4 text-primary-400 text-[1.125em] font-bold mb-2">Other options</h4>
      <button @click="playerDetectionOptionsDialog.visible = true">Advanced video player options</button>
    </div>
  </div>


  <Popup
    v-if="playerDetectionOptionsDialog.visible"
    title="Player detection options"
    :clientSideButtons="true"
  >
    <PlayerSelectorAdvancedForm
      role="popup"
      :settings="settings"
      :siteSettings="siteSettings"
      @close="playerDetectionOptionsDialog.visible = false"
    ></PlayerSelectorAdvancedForm>
  </Popup>
</template>

<script lang="ts">
import { defineComponent } from 'vue';

import Popup from '@components/common/Popup.vue';
import PlayerSelectorAdvancedForm from '@components/segments/PlayerElementSelection/Panels/PlayerSelectorAdvancedForm.vue';

import ExtensionMode from '@src/common/enums/ExtensionMode.enum';
import VideoAlignmentType from '@src/common/enums/VideoAlignmentType.enum';
import CropModePersistence from '@src/common/enums/CropModePersistence.enum';
import EmbeddedContentSettingsOverridePolicy from '@src/common/enums/EmbeddedContentSettingsOverridePolicy.enum';
import { InputHandlingMode } from '@src/common/enums/InputHandlingMode.enum';
import AspectRatioType from '@src/common/enums/AspectRatioType.enum';
import { ArVariant } from '@src/common/interfaces/ArInterface';
import StretchType from '@src/common/enums/StretchType.enum';

export default defineComponent({
  components: {
    Popup,
    PlayerSelectorAdvancedForm,
  },
  props: [
    'settings',
    'siteSettings',
    'isDefaultConfiguration',
    'showPlayerSettings',
    'visibleSegments', // object of {[segment: string]: true}
  ],
  data() {
    return {
      CropModePersistence,
      AspectRatioType,
      ArVariant,
      StretchType,
      VideoAlignmentType,
      ExtensionMode,
      EmbeddedContentSettingsOverridePolicy,
      InputHandlingMode,
      alignmentOptions: [
        {label: 'Top left', arguments: {x: VideoAlignmentType.Left, y: VideoAlignmentType.Top}},
        {label: 'Top center', arguments: {x: VideoAlignmentType.Center, y: VideoAlignmentType.Top}},
        {label: 'Top right', arguments: {x: VideoAlignmentType.Right, y: VideoAlignmentType.Top}},
        {label: 'Left', arguments: {x: VideoAlignmentType.Left, y: VideoAlignmentType.Center}},
        {label: 'Center', arguments: {x: VideoAlignmentType.Center, y: VideoAlignmentType.Center}},
        {label: 'Right', arguments: {x: VideoAlignmentType.Right, y: VideoAlignmentType.Center}},
        {label: 'Bottom left', arguments: {x: VideoAlignmentType.Left, y: VideoAlignmentType.Bottom}},
        {label: 'Bottom center', arguments: {x: VideoAlignmentType.Center, y: VideoAlignmentType.Bottom}},
        {label: 'Bottom right', arguments: {x: VideoAlignmentType.Right, y: VideoAlignmentType.Bottom}}
      ],
      playerDetectionOptionsDialog: {
        visible: false,
      },
      defaultCropCommand: 'set-ar',
    }
  },
  mixins: [

  ],
  computed: {
    simpleExtensionSettings() {
      return this.computeSiteSettingsObject('site');
    },
    simpleEffectiveSettings() {
      return this.computeSiteSettingsObject('site-effective');
    },
    simpleDefaultSettings() {
      return this.computeDefaultOptionLabels();
    },
    siteDefaultCrop() {
      const crop = this.siteSettings.raw?.defaults?.crop ?? {type: AspectRatioType.Automatic};
      delete crop.variant;
      return JSON.stringify(crop);
    },
    siteDefaultStretch() {
      return this.siteSettings.raw?.defaults?.stretch ? JSON.stringify(this.siteSettings.raw?.defaults?.stretch) : JSON.stringify(StretchType.Default);
    },
    siteDefaultAlignment() {
      return this.siteSettings.raw?.defaults?.alignment ? JSON.stringify(this.siteSettings.raw?.defaults?.alignment) : JSON.stringify({x: VideoAlignmentType.Default, y: VideoAlignmentType.Default});
    },
    siteDefaultCropFitAard() {
      return this.siteSettings.raw?.defaults?.cropFitAard ?? (this.isDefaultConfiguration ? ArVariant.FitVideo : ArVariant.Default);
    },
    siteDefaultCropFit() {
      return this.siteSettings.raw?.defaults?.cropFit ?? (this.isDefaultConfiguration ? ArVariant.FitVideo : ArVariant.Default);
    },
    siteDefaultCropPersistence() {
      return this.siteSettings.raw?.persistCSA ?? CropModePersistence.Default;
    },
    defaultPersistenceLabel() {
      switch (this.siteSettings.defaultSettings.persistCSA) {
        case CropModePersistence.CurrentSession:
          return 'current session';
        case CropModePersistence.Disabled:
          return 'disabled';
        case CropModePersistence.UntilPageReload:
          return 'until page reload';
        case CropModePersistence.Forever:
          return 'Always persist';
      }

      return '??';
    }
  },
  mounted() {
    this.forceRefreshPage();
  },
  methods: {
    computeSiteSettingsObject(getFor = 'site') {
      const out = {};
      for (const key in this.settings.default.sites['@global']) {
        out[key] = this.compileSimpleSettings(key, getFor);
      }
      return out;
    },
    computeDefaultOptionLabels() {
      const out = {};
      for (const key in this.settings.default.sites['@global']) {
        out[key] = this.getDefaultOptionLabel(key);
      }
      return out;
    },

    /**
     * Compiles our extension settings into more user-friendly options
     */
    compileSimpleSettings(component, getFor = 'site'): ExtensionMode {
      let settingsData;
      switch (getFor) {
        case 'site':
          settingsData = this.siteSettings?.raw;
          break;
        case 'site-effective':
          settingsData = this.siteSettings?.data;
          break;
        case 'default':
          settingsData = this.settings.active.sites['@global'];
          break;
      }

      return settingsData?.[component] ?? ExtensionMode.Default;
    },

    /**
     * Gets option labels for default values of each option
     */
    getDefaultOptionLabel(component) {
      const componentValue: ExtensionMode | InputHandlingMode | EmbeddedContentSettingsOverridePolicy = this.compileSimpleSettings(component, 'default');

      if (component === 'overrideWhenEmbedded') {
        switch (componentValue) {
          case EmbeddedContentSettingsOverridePolicy.Default:
            return 'default';
          case EmbeddedContentSettingsOverridePolicy.Always:
            return 'yes';
          case EmbeddedContentSettingsOverridePolicy.Never:
            return 'no';
          default:
            return '<invalid value>';
        }
      }

      if (component === 'applyToEmbeddedContent') {
        switch (componentValue as EmbeddedContentSettingsOverridePolicy) {
          case EmbeddedContentSettingsOverridePolicy.Always:
            return 'always(-ish)';
          case EmbeddedContentSettingsOverridePolicy.UseAsDefault:
            return 'when no settings exist for embedded content';
          case EmbeddedContentSettingsOverridePolicy.Never:
            return 'never';
          case EmbeddedContentSettingsOverridePolicy.Default:
            return 'default';
          default:
            return '<invalid value>';
        }
      }

      if (component === 'enableKeyboard') {
        switch (componentValue as InputHandlingMode) {
          case InputHandlingMode.Disabled:
            return 'disabled';
          case InputHandlingMode.Enabled:
            return 'enabled';
        }
      }

      switch (componentValue as ExtensionMode) {
        case ExtensionMode.Disabled:
          return 'disabled';
        case ExtensionMode.Default:
          return 'default';
        case ExtensionMode.FullScreen:
          return 'fullscreen only';
        case ExtensionMode.Theater:
          return 'fullscreen & theater';
        case ExtensionMode.All:
          return 'always';
        default:
          return '<Invalid value>';
      }
    },

    getDefaultCrop(command) {
      for (const cmd of this.settings?.active.commands.crop) {
        const args = cmd.arguments;
        delete args.variant;
        if (JSON.stringify(args) === JSON.stringify(command)) {
          return cmd.label;
        }
      }

      return 'Unknown';
    },

    getCommandValue(availableCommands, command) {
      for (const cmd of availableCommands) {
        if (JSON.stringify(cmd.arguments) === JSON.stringify(command)) {
          return cmd.label;
        }
      }
      return 'Unknown command';
    },

    getAlignmentLabel(alignment) {
      // in case default settings don't have this set
      if (!alignment) {
        return 'Center'
      }

      let x, y;
      if (alignment.x === VideoAlignmentType.Center) {
        x = 'center';
      } else if (alignment.x === VideoAlignmentType.Left) {
        x = 'left';
      } else if (alignment.x === VideoAlignmentType.Right) {
        x = 'right';
      } else {
        x = '??'
      }

      if (alignment.y === VideoAlignmentType.Center) {
        y = 'center';
      } else if (alignment.y === VideoAlignmentType.Bottom) {
        y = 'bottom';
      } else if (alignment.y === VideoAlignmentType.Top) {
        y = 'top';
      } else {
        y = '???'
      };

      if (x === y) {
        return x;
      }
      return `${y} ${x}`;
    },
    getOption(option) {

    },
    async setOption(option, $event, extras = {}) {
      const value = $event?.target?.value ?? {};

      let commandArguments;
      // if argument is json, parse json. Otherwise, pass the value as-is
      try {
        const intermediary = value !== undefined ? JSON.parse(value) : undefined;
        // spreading a number (e.g. cropFit) would turn it into {}
        commandArguments = (intermediary !== null && typeof intermediary === 'object')
          ? {...intermediary, ...extras}
          : intermediary;
      } catch(e) {
        commandArguments = value;
      }

      if (commandArguments.useDefault) {
        switch (option) {
          case 'defaults.crop':
            commandArguments = {type: AspectRatioType.Default}
            break;
          case 'defaults.cropFit':
          case 'defaults.cropFitAard':
          case 'defaults.stretch':
          case 'persistCSA':
            commandArguments = StretchType.Default; // -1 for all of the above
            break;
          case 'defaults.alignment':
            commandArguments = {x: VideoAlignmentType.Default, y: VideoAlignmentType.Default};
            break;
        }
      }

      // set correct variant, if setting crop
      if (option === 'defaults.crop') {
        // when saving, we remove 'variant' property. If variant is missing from crop command argument,
        // defaults.cropFit and defaults.cropFitAard will be used (as needed)
        delete commandArguments.variant;
      }

      await this.siteSettings.set(option, commandArguments, {reload: false});

      // we also need to force re-compute all watchers, otherwise UI will lag behind
      // actual state of settings until reload
      this.forceRefreshPage();
    },
    forceRefreshPage() {
      this._computedWatchers?.simpleExtensionSettings?.run();
      this._computedWatchers?.simpleDefaultSettings?.run();
      this._computedWatchers?.siteDefaultCrop?.run();
      this._computedWatchers?.siteDefaultStretch?.run();
      this._computedWatchers?.siteDefaultAlignment?.run();
      this._computedWatchers?.siteDefaultCropPersistence?.run();
      this._computedWatchers?.defaultPersistenceLabel?.run();

      this.$nextTick( () => this.$forceUpdate());
    },

    setSiteOption(optionPath, event) {
      const value = event.target.value;
      this.siteSettings.set(optionPath, value);
    },

    setExtensionMode(component, event) {
      const option = event.target.value;

      // event.target.value is always string (experimentally proven fact),
      // but all dropdown are either non-numeric strings or numbers
      this.siteSettings.set(component, isNaN(+option) ? option : +option);
    },

    //#region ADVANCED VIDEO PLAYER SETTINGS
    /**
     *
     */
    //#endregion
  }

});
</script>

<style scoped>
</style>
