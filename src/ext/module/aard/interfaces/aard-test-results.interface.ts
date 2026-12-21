import { AardSettings } from '../../../../common/interfaces/SettingsInterface'
import { AardUncertainReason } from '../enums/aard-letterbox-uncertain-reason.enum'
import { LetterboxOrientation } from '../enums/letterbox-orientation.enum'

export interface AardTestResult_SubtitleRegion {
  firstBlank: number,
  lastBlank: number,
  firstSubtitle: number,
  lastSubtitle: number,
  firstImage: number,
  lastImage: number,
  firstInvalidation: number,

  imageUncertain: boolean,

  hasSubtitle: boolean,
  subtitlesUnstable: boolean,
  subtitleConfirmations: number,  // how many times was subtitle detected in the region


  // NOTE: nothing in stability resets between runs, as there should
  // be no meaningful difference between running on stale data and running
  // on reset data ... probably
  stability: {
    scanSlot: number,
    lineSlot: number,
    buffer: number[],
    lineSize: number,
    slotSize: number,
    intervalFrame: number,
  },
  certainty: {
    lastCheckedRow: number,
    scoreBuffer: number[],
    compactedScoreBuffer: number[]
  }
}

export interface AardTestResultFlags {
  noLetterbox: boolean,
  doubleLetterbox: boolean,
  arStable: boolean,
  arUnstable: boolean,
  cropInvalidated: boolean,
  cropMaintaining: boolean,
  noSubtitles: boolean,
  subtitlesUncertain: boolean,
  subtitlesConfirmed: boolean
}

export interface AardTestResults {
  isFinished: boolean,
  lastStage: number,
  letterboxOrientation: LetterboxOrientation,
  lastValidLetterboxOrientation: LetterboxOrientation,
  subtitleDetected: boolean,
  blackLevel: number,       // is cumulative
  blackThreshold: number,   // is cumulative

  guardLine: {
    front: number,
    back: number,
  },
  aspectRatioCheck: {
    frontCandidate: number,
    backCandidate: number,
  },
  aspectRatioUncertain: boolean,
  aspectRatioCorrectionPointless: boolean,
  aspectRatioUpdated: boolean,


  activeAspectRatio: number,  // is cumulative, deprecate in favour of detectedAr and appliedAr
  detectedAr: number,
  appliedAr: number,

  letterboxSize: number,
  letterboxOffset: number,  // signed canvas lines; positive means the content is shifted toward the bottom/right
  letterboxSizeWithSubtitles: number,
  aspectRatioInvalid: boolean,
  levels: {
    blackLevel: number,
    weakImage: number,
    image: number,
    subtitleLow: number,
    subtitleHigh: number,
  },
  subtitleScan: {
    // Positions from the last confirmed detection; -1 means no subtitle on that side.
    lastConfirmed?: {top: number, bottom: number},
    regions: {
      top: AardTestResult_SubtitleRegion,
      bottom: AardTestResult_SubtitleRegion
    },
  },
  activeLetterbox: {
    consecutiveInvalidations: number,
    width: number,
    offset: number,
    orientation: LetterboxOrientation
  },
  stability: {
    deltas: number[],
    ratios: number[],
    frontOffsets: number[],
    backOffsets: number[],
    deltaIndex: number,
    ratioIndex: number,
    offsetIndex: number,
    timeDuration: NodeJS.Timeout,
    lastAppliedFrontOffset: number,
    lastAppliedBackOffset: number,
  },
  aspectRatioUncertainReason?: AardUncertainReason,
  aspectRatioInvalidReason?: string,
  flags: AardTestResultFlags,
}

export function initAardTestResults(settings: AardSettings): AardTestResults {

  // add one extra slot for on/off status change count at the end. We keep this
  // info because the buffer doesn't reset between runs
  const stabilityLineSize = (settings.subtitles.stopAfterDetections + 1);

  // add one extra slot for current run cache, because we'll discard empty lines
  // from our subtitle stability calculations
  const stabilityScanSize = stabilityLineSize * settings.subtitles.stability.scanLines + 1;
  const stabilityBufferSize = 2    // ← letter ON index + letter OFF index
    * stabilityScanSize
    * settings.subtitles.stability.confirmationScans;

  return {
    isFinished: true,
    lastStage: 0,
    letterboxOrientation: LetterboxOrientation.NotKnown,
    lastValidLetterboxOrientation: LetterboxOrientation.NotKnown,
    blackLevel: settings.blackLevels.defaultBlack,
    blackThreshold: 16,
    detectedAr: -1,
    appliedAr: -1,
    guardLine: {
      front: -1,
      back: -1,
    },
    aspectRatioCheck: {
      frontCandidate: 0,
      backCandidate: 0,
    },
    aspectRatioUncertain: false,
    aspectRatioCorrectionPointless: false,
    subtitleDetected: false,
    subtitleScan: {
      regions: {
        top: {
          firstBlank: -1,
          lastBlank: -1,
          firstSubtitle: -1,
          lastSubtitle: -1,
          firstImage: -1,
          lastImage: -1,
          firstInvalidation: -1,
          imageUncertain: false,

          subtitleConfirmations: 0,
          hasSubtitle: false,
          subtitlesUnstable: false,

          stability: {
            scanSlot: 0,
            lineSlot: 0,
            intervalFrame: 0,
            lineSize: stabilityLineSize,
            slotSize: stabilityScanSize,
            buffer: new Array<number>(stabilityBufferSize).fill(0),
          },
          certainty: {
            scoreBuffer: new Array<number>(+settings.canvasDimensions.sampleCanvas.height).fill(-1),
            compactedScoreBuffer: new Array<number>(+settings.canvasDimensions.sampleCanvas.height).fill(0),
            lastCheckedRow: -1,
          },
        },
        bottom: {
          firstBlank: -1,
          lastBlank: -1,
          firstSubtitle: -1,
          lastSubtitle: -1,
          firstImage: -1,
          lastImage: -1,
          firstInvalidation: -1,
          imageUncertain: false,

          subtitleConfirmations: 0,

          hasSubtitle: false,
          subtitlesUnstable: false,

          stability: {
            scanSlot: 0,
            lineSlot: 0,
            intervalFrame: 0, // must be same, otherwise debug results display is broken
            lineSize: stabilityLineSize,
            slotSize: stabilityScanSize,
            buffer: new Array<number>(stabilityBufferSize).fill(0),
          },
          certainty: {
            scoreBuffer: new Array<number>(+settings.canvasDimensions.sampleCanvas.height).fill(-1),
            compactedScoreBuffer: new Array<number>(+settings.canvasDimensions.sampleCanvas.height).fill(0),
            lastCheckedRow: -1,
          },
        }
      },

    },
    activeLetterbox: {
      consecutiveInvalidations: 0,
      width: 0,
      offset: 0,
      orientation: LetterboxOrientation.NotLetterbox
    },
    aspectRatioUpdated: false,
    activeAspectRatio: 0,
    letterboxSize: 0,
    letterboxOffset: 0,
    letterboxSizeWithSubtitles: 0,
    aspectRatioInvalid: false,

    levels: {
      blackLevel: 0,
      weakImage: 0,
      image: 0,
      subtitleLow: 0,
      subtitleHigh: 0,
    },

    stability: {
      deltaIndex: 0,
      ratioIndex: 0,
      offsetIndex: 0,
      deltas: new Array<number>(+settings.stability.deltaSampleCount).fill(0),
      ratios: new Array<number>(+settings.stability.arSampleCount).fill(0),
      frontOffsets: new Array<number>(+settings.stability.arSampleCount).fill(0),
      backOffsets: new Array<number>(+settings.stability.arSampleCount).fill(0),
      timeDuration: setTimeout(() => {}, 0), // dummy timeout
      lastAppliedFrontOffset: 0,
      lastAppliedBackOffset: 0,
    },

    flags: {
      noLetterbox: false,
      doubleLetterbox: false,
      arStable: false,
      arUnstable: false,
      cropInvalidated: false,
      cropMaintaining: false,
      noSubtitles: false,
      subtitlesUncertain: false,
      subtitlesConfirmed: false
    }
  }
}

export function resetGuardLine(results: AardTestResults) {
  results.guardLine.front = -1;
  results.guardLine.back = -1;
}

export function resetAardTestResults(results: AardTestResults): void {
  results.isFinished = false;
  results.lastStage = 0;
  results.aspectRatioUpdated = false;
  results.aspectRatioUncertainReason = undefined;
  results.aspectRatioInvalid = false;
  results.letterboxOrientation = LetterboxOrientation.NotKnown;

  // subtitle scan only runs on letterbox frames. If this flag isn't cleared every frame, a stale
  // detection from an earlier frame is acted upon in frames where the scan didn't run.
  results.subtitleDetected = false;

  // reset flags for debug
  results.flags.noLetterbox = false;
  results.flags.doubleLetterbox = false;
  results.flags.arStable = false;
  results.flags.arUnstable = false;
  results.flags.cropInvalidated = false;
  results.flags.cropMaintaining = false;
  results.flags.subtitlesUncertain = false;
  results.flags.subtitlesConfirmed = false;
}



export function resetSubtitleScanRegion(region: AardTestResult_SubtitleRegion) {
  region.firstBlank = -1;
  region.lastBlank = -1;
  region.firstSubtitle = -1;
  region.lastSubtitle = -1;
  region.firstImage = -1;
  region.lastImage = -1;
  region.firstInvalidation = -1;
  region.subtitleConfirmations = 0;

  region.imageUncertain = false;
  region.hasSubtitle = false;
  region.subtitlesUnstable = false;
}

export function resetSubtitleScanResults(results: AardTestResults): void {
  resetSubtitleScanRegion(results.subtitleScan.regions.top);
  resetSubtitleScanRegion(results.subtitleScan.regions.bottom);
}
