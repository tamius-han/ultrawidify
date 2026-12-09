export enum AardUncertainReason {
  InsufficientEdgeDetectionQuality = 1,
  LetterboxNotCenteredEnough = 2,
  TopAndBottomRowMismatch = 3,
  InvalidImageDetection = 4,
  AspectRatioTooWide = 5,
  OnlyOneEdgeChanged = 6,
  ImageDetectionUncertain = 7,
  SubtitlesDetectedWhileNotLetterboxed = 8,
  EdgeNotValid = 9,
}
