import * as echarts from 'echarts/core'
import { BarChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts'
import {
  GridComponent, LegendComponent, MarkLineComponent, ToolboxComponent,
  TooltipComponent, VisualMapComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  BarChart, LineChart, ScatterChart, HeatmapChart, GridComponent,
  TooltipComponent, LegendComponent, VisualMapComponent, ToolboxComponent,
  MarkLineComponent, CanvasRenderer
])

export const chartPalette = {
  primary: '#b54732',
  primarySoft: '#e6a294',
  info: '#285f73',
  success: '#27785d',
  warning: '#a56616',
  danger: '#b33a3a',
  copper: '#80634a',
  ink: '#1c252b',
  secondary: '#606966',
  border: '#e6e1d8',
  grid: '#eae5dc'
}

echarts.registerTheme('housing', {
  color: [chartPalette.primary, chartPalette.info, chartPalette.success, chartPalette.warning, chartPalette.copper, chartPalette.danger],
  backgroundColor: 'transparent',
  textStyle: { fontFamily: 'Source Han Sans SC, Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif', color: chartPalette.ink },
  title: { textStyle: { fontSize: 14, fontWeight: 600, color: chartPalette.ink } },
  legend: { textStyle: { color: chartPalette.secondary, fontSize: 12 } },
  tooltip: {
    backgroundColor: 'rgba(255,255,255,.98)',
    borderColor: chartPalette.border,
    borderWidth: 1,
    textStyle: { color: chartPalette.ink, fontSize: 12 },
    extraCssText: 'box-shadow: 0 8px 24px rgba(28,37,43,.10); border-radius: 8px;'
  },
  categoryAxis: {
    axisLine: { lineStyle: { color: chartPalette.border } },
    axisTick: { show: false },
    axisLabel: { color: chartPalette.secondary, fontSize: 11 },
    splitLine: { show: false }
  },
  valueAxis: {
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: chartPalette.secondary, fontSize: 11 },
    splitLine: { lineStyle: { color: chartPalette.grid, type: 'dashed' } }
  }
})

export default echarts