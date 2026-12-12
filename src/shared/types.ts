export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024; // 2MB YouTube limit

export type BackgroundType = 'video' | 'image' | 'solid' | 'gradient';

export interface BackgroundConfig {
  type: BackgroundType;
  color: string;
  gradientStart: string;
  gradientEnd: string;
  gradientAngle: number;
  imageDataUrl?: string;
  overlayColor: string;
  overlayOpacity: number;
  fit: 'cover' | 'contain';
}

export interface BaseLayer {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
}

export type FontWeight = '400' | '500' | '600' | '700' | '800' | '900';

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: FontWeight;
  fontStyle: 'normal' | 'italic';
  align: 'left' | 'center' | 'right';
  fill: string;
  stroke: string;
  strokeWidth: number;
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  backgroundEnabled: boolean;
  backgroundColor: string;
  backgroundPaddingX: number;
  backgroundPaddingY: number;
  backgroundRadius: number;
  lineHeight: number;
  letterSpacing: number;
  uppercase: boolean;
}

export interface ShapeLayer extends BaseLayer {
  type: 'shape';
  shapeType: 'rect' | 'circle';
  fill: string;
  gradientEnabled: boolean;
  gradientStart: string;
  gradientEnd: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  src: string;
  cornerRadius: number;
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
}

export type Layer = TextLayer | ShapeLayer | ImageLayer;

export interface DesignDocument {
  background: BackgroundConfig;
  layers: Layer[];
}

export interface ThumbnailTemplate {
  id: string;
  name: string;
  category: string;
  createdAt: number;
  updatedAt: number;
  design: DesignDocument;
}

export interface VideoProjectRecord {
  videoId: string;
  title: string;
  updatedAt: number;
  design: DesignDocument;
}

export interface VideoItem {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  duration?: string;
  visibility?: string;
}

export interface BulkVideoOverride {
  customTitle?: string;
  customShortTitle?: string;
  customEpisode?: number;
  textOverrides?: Record<string, string>;
}

export interface UpdateStatus {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  downloadUrl: string;
  notes?: string;
  checkedAt: number;
}

export type BackgroundRequest =
  | {
      type: 'UPLOAD_THUMBNAIL';
      videoId: string;
      base64Data: string;
      mimeType: 'image/jpeg' | 'image/png';
    }
  | {
      type: 'FETCH_IMAGE_DATA_URL';
      url: string;
      videoId?: string;
    }
  | {
      type: 'OPEN_EDITOR_TAB';
      hash?: string;
    }
  | {
      type: 'GET_UPDATE_STATUS';
    }
  | {
      type: 'CHECK_FOR_UPDATES';
    };

export type StudioContentRequest =
  | {
      type: 'STUDIO_CHECK_ON_EDIT_PAGE';
      videoId: string;
    }
  | {
      type: 'STUDIO_EXECUTE_UPLOAD';
      videoId: string;
      base64Data: string;
      mimeType: 'image/jpeg' | 'image/png';
    };

export interface BackgroundResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: 'TIMEOUT' | 'NOT_FOUND' | 'FORBIDDEN' | 'NETWORK' | 'UNKNOWN';
}

export interface EditorInitPayload {
  mode: 'single' | 'bulk';
  videos: VideoItem[];
  channelName?: string;
}

export type BridgeToEditorMessage = {
  type: 'YTB_THUMB_INIT';
  payload: EditorInitPayload;
};

export type BridgeToStudioMessage =
  | { type: 'YTB_THUMB_READY' }
  | { type: 'YTB_THUMB_CLOSE' }
  | {
      type: 'YTB_THUMB_UPDATED';
      updates: Array<{ videoId: string; dataUrl: string }>;
    };
