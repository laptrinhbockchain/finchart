declare module '@finchart/indicator-standard/*' {
  export const calculate: (...args: any[]) => any
  export const plotConfig: any[]
  export const hlineConfig: any[]
  export const fillConfig: any[]
}
