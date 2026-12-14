import { AardSettings } from '../../../../common/interfaces/SettingsInterface'
import { AardUncertainReason } from '../enums/aard-letterbox-uncertain-reason.enum'
import { LetterboxOrientation } from '../enums/letterbox-orientation.enum'

export interface AardMem_SubtitleScan {
  linePhaseLengths: number[],
  darkPhases: number[],       // phases where pixel is 'dark'
  nonDarkPhases: number[],    // phases where pixel is not 'dark'
  imagePhases: number[],      // phases where pixel is not 'dark' and not 'subtitle'
  subtitleHalfPhases: number[],   // phases where pixel is 'subtitle' but not full
  subtitleFullPhases: number[],   // phases where pixel is 'subtitle'
  phaseLengthFrequency: number[]
}

export interface AardMem {
  subtitleScan: AardMem_SubtitleScan,
  imageCertaintyCache: number[],

  arCache: {
    fileAr: number,
    canvasAr: number,

    /**
     * canvas is always at fixed aspect ratio. This means videos in non-16:9 values will get squished to
     * 16:9 aspect ratio. Chosen strategy of this addon is to assume that the video is being stretched
     * horizontally in such scenarios.
     *
     * canvasArStretch:  multiply canvas width by this much in order to get how wide the video would be,
     *                   if it were unstretched and displayed at the same height as our sampling canvas
     * compensatedWidth: canvas.width * canvasArStretch
     */
    canvasArStretch: number,
    compensatedWidth: number,
  }
}

let totalPhaseArraySize: number;
let perTypePhaseArraySize: number;
export function initAardMem(settings: AardSettings): AardMem {
  totalPhaseArraySize = settings.subtitles.maxPhasesTotal + 1;
  perTypePhaseArraySize = settings.subtitles.maxPhasesPerType + 1;

  const createPhaseBuffer = () => {
    const buffer = new Array<number>(perTypePhaseArraySize).fill(0);
    buffer[perTypePhaseArraySize - 1] = -1;
    return buffer;
  };

  return {
    subtitleScan: {
      linePhaseLengths: new Array<number>(totalPhaseArraySize).fill(0),
      darkPhases: createPhaseBuffer(),
      nonDarkPhases: createPhaseBuffer(),
      imagePhases: createPhaseBuffer(),
      subtitleHalfPhases: createPhaseBuffer(),
      subtitleFullPhases: createPhaseBuffer(),
      phaseLengthFrequency: new Array<number>(settings.subtitles.maxValidLetter + 1).fill(0),
    },
    imageCertaintyCache: new Array<number>(Math.max(settings.canvasDimensions.sampleCanvas.width, settings.canvasDimensions.sampleCanvas.height)).fill(0),
    arCache: {
      canvasAr: 0,
      fileAr: 0,
      canvasArStretch: 0,
      compensatedWidth: 0,
    }
  }
}

export function clearImageCertaintyCache(mem: AardMem) {
  for (let i = 0; i < mem.imageCertaintyCache.length; i++) {
    mem.imageCertaintyCache[i] = -1;
  }
}

export function clearSubtitleScanPhaseBuffers(mem: AardMem, scanConf: AardSettings['subtitles']) {
  const changeCountIndex = scanConf.maxPhasesPerType;
  const combinedPhasesChangeCountIndex = scanConf.maxPhasesTotal;

  mem.subtitleScan.darkPhases[0] = 0;
  mem.subtitleScan.nonDarkPhases[0] = 0;
  mem.subtitleScan.imagePhases[0] = 0;
  mem.subtitleScan.subtitleHalfPhases[0] = 0;
  mem.subtitleScan.subtitleFullPhases[0] = 0;
  mem.subtitleScan.darkPhases[changeCountIndex] = -1;
  mem.subtitleScan.nonDarkPhases[changeCountIndex] = -1;
  mem.subtitleScan.imagePhases[changeCountIndex] = -1;
  mem.subtitleScan.subtitleHalfPhases[changeCountIndex] = -1;
  mem.subtitleScan.subtitleFullPhases[changeCountIndex] = -1;

  mem.subtitleScan.linePhaseLengths[0] = 0;
  mem.subtitleScan.linePhaseLengths[combinedPhasesChangeCountIndex] = -1;

  for (let i = 1; i < mem.subtitleScan.phaseLengthFrequency.length - 1; i++) {
    mem.subtitleScan.phaseLengthFrequency[i] = 0;
  }
}
