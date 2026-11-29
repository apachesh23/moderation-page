// Реестр инструментов режимов редактора: id режима → компонент инструмента.
// Инструмент получает ctx от CanvasViewport (вид, координаты, данные проекции) — контракт описан в CropTool.jsx.
// Режим без инструмента просто показывает картинку (с применёнными кропом и поворотом).
import { CropTool } from './CropTool.jsx';
import { MeasureTool } from './MeasureTool.jsx';
import { SimpleTool } from './SimpleTool.jsx';
import { MaskTool } from './MaskTool.jsx';
import { PositionTool } from './PositionTool.jsx';
import { RoomTool } from './RoomTool.jsx';

export const MODE_TOOLS = {
  crop: CropTool,
  simple: SimpleTool,
  measure: MeasureTool,
  mask: MaskTool,
  position: PositionTool,
  room: RoomTool,
};
