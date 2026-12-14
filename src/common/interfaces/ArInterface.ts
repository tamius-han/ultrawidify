import AspectRatioType from '../enums/AspectRatioType.enum';

export enum ArVariant {
  Default = -1,
  FitVideo = 0,
  FillFrame = 1,
  None = 2,
}

export interface Ar {
  type: AspectRatioType,
  ratio?: number,
  variant?: ArVariant,
  offset?: number,  // signed displacement of the content center as a fraction of the video dimension
  offsetAxis?: 'x' | 'y',
  transitionTime?: number,  // duration in ms; 0 cancels transitions, undefined uses default CSS behavior
}
