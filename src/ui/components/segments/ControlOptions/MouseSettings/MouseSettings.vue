<template>
  <div class="flex flex-col relative w-full">
    <h2 class="text-[1.75em]">Mouse controls</h2>
    <div>
      <div class="field">
        <div class="label">
          Align video on mouse move while holding:
        </div>
        <div class="flex flex-input select">
          <ModifierSelector
            :selectedModifiers="settings.active.mouseOptions.alignment.activation"
            @update:selectedModifiers="updateOptions('alignment', $event)"
          >
          </ModifierSelector>
        </div>
      </div>

      <div class="field">
        <div class="label">
          Pan video on mouse move while holding:
        </div>
        <div class="flex flex-input select">
          <ModifierSelector
            :selectedModifiers="settings.active.mouseOptions.panning.activation"
            @update:selectedModifiers="updateOptions('panning', $event)"
          >
          </ModifierSelector>
        </div>
      </div>

      <div class="field">
        <div class="label">
          <input type="checkbox"
            v-model="settings.active.mouseOptions.invertPan"
            @change="saveSettings()"
          >
        </div>
        <div class="text-left">
          Invert pan direction
        </div>
      </div>

      <div class="field">
        <div class="label">
          Zoom video by scrolling and holding:
        </div>
        <div class="flex flex-input select">
          <ModifierSelector
            :showCtrlKey="false"
            :selectedModifiers="settings.active.mouseOptions.zoom.activation"
            @update:selectedModifiers="updateOptions('zoom', $event)"
          >
          </ModifierSelector>
        </div>
      </div>

      <div class="field">
        <div class="label">
          <input type="checkbox"
            v-model="settings.active.mouseOptions.invertZoom"
            @change="saveSettings()"
          >
        </div>
        <div class="text-left">
          Invert zoom direction
        </div>
      </div>

      <div class="field">
        <div class="label">
          Show in-player UI when moving mouse and holding:
        </div>
        <div class="flex flex-input select">
          <ModifierSelector
            :showCtrlKey="false"
            :selectedModifiers="settings.active.ui.inPlayer.activateWithKey"
            @update:selectedModifiers="updatePlayerUIActivator($event)"
          >
          </ModifierSelector>
        </div>
      </div>

      <div class="field">
        <div class="label">
          <input type="checkbox"
            v-model="settings.active.ui.inPlayer.activateWithCtrl"
            @change="saveSettings()"
          >
        </div>
        <div class="text-left">
          Show in-player UI on <code>Ctrl</code> + mouse move
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import ModifierSelector from '@src/ui/components/common/ModifierSelector.vue';
import { defineComponent } from 'vue';

export default defineComponent({
  components: {
    ModifierSelector,
  },
  data() {
    return {
      state: null,
    }
  },
  mixins: [
  ],
  props: [
    'settings',      // required for buttons and actions, which are global
  ],
  mounted() {
  },
  methods: {
    reload() {
      this.$nextTick( () => {this.$forceUpdate()});
    },
    updateOptions(optionType: string, value: string[]) {
      this.settings.active.mouseOptions[optionType].activation = value;
      this.settings.active.mouseOptions[optionType].computedActivation = value.map(x => x.charAt(0)).join('');
      this.settings.saveWithoutReload();
    },
    updatePlayerUIActivator(value: string[]) {
      this.settings.active.ui.inPlayer.activateWithKey = value;
      this.settings.active.ui.inPlayer.computedActivateWithKey = value.map(x => x.charAt(0)).join('');
      this.settings.saveWithoutReload();
    },
    updatePanOptions() {
      // this.settings.active.mouseOptions.ctrlPan = this.optionCache.mousePan.includes('ctrl');
      // this.settings.active.mouseOptions.shiftPan = this.optionCache.mousePan.includes('shift');
      // this.settings.saveWithoutReload();
    },
    resetToDefault() {
      this.settings.active.commands = JSON.parse(JSON.stringify(this.settings.default.commands));
      this.settings.save();
    },
    saveSettings() {
      this.settings.saveWithoutReload();
    }
  }
});
</script>
<style lang="postcss" scoped>
@import '@src/main.css'; /** postcss processor doesn't support aliases */

</style>
