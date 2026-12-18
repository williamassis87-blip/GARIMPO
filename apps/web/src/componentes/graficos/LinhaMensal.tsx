import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { GRADE, SUPERFICIE, TEXTO_2 } from './cores'

export interface Serie { chave: string; nome: string; cor: string }
export interface PontoMes { mes: string; rotulo: string; [k: string]: number | string }

/**
 * Linhas por mês com cruz + tooltip. Clique num mês para filtrar a página (drill temporal).
 * Uma escala só: medidas de grandezas diferentes vão em gráficos separados.
 */
export default function LinhaMensal({ titulo, subtitulo, pontos, series, formatar, mesAtivo, aoClicarMes }: {
  titulo: string
  subtitulo?: string
  pontos: PontoMes[]
  series: Serie[]
  formatar: (v: number) => string
  mesAtivo: string | null
  aoClicarMes: (mes: string | null) => void
}) {
  const clicar = (estado: { activeTooltipIndex?: number | string | null } | null) => {
    const i = estado?.activeTooltipIndex
    if (i === undefined || i === null) return
    const p = pontos[Number(i)]
    if (p) aoClicarMes(mesAtivo === p.mes ? null : p.mes)
  }
  return (
    <div className="cartao">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{titulo}</h3>
          {subtitulo && <p className="text-xs text-slate-500">{subtitulo}</p>}
        </div>
        {series.length > 1 && (
          <ul className="flex gap-3 text-xs text-slate-600">
            {series.map((s) => (
              <li key={s.chave} className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: s.cor }} />{s.nome}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="h-56">
        <ResponsiveContainer>
          <LineChart data={pontos} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} onClick={clicar as never} style={{ cursor: 'pointer' }}>
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="rotulo" tickLine={false} axisLine={false} tick={{ fill: TEXTO_2, fontSize: 11 }} />
            <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: TEXTO_2, fontSize: 11 }} tickFormatter={(v) => formatar(Number(v))} />
            <Tooltip
              cursor={{ stroke: TEXTO_2, strokeDasharray: '3 3' }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null
                return (
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow">
                    <div className="mb-1 font-medium">{label}</div>
                    {payload.map((p) => (
                      <div key={String(p.dataKey)} className="flex items-center gap-1.5">
                        <span className="h-0.5 w-3 rounded" style={{ background: p.color }} />
                        <span className="text-slate-600">{p.name}:</span>
                        <span className="tabular-nums">{formatar(Number(p.value))}</span>
                      </div>
                    ))}
                    <div className="mt-1 text-slate-500">Clique para filtrar este mês</div>
                  </div>
                )
              }}
            />
            {series.map((s) => (
              <Line key={s.chave} type="monotone" dataKey={s.chave} name={s.nome} stroke={s.cor} strokeWidth={2}
                dot={(props: { cx?: number; cy?: number; index?: number }) => {
                  const ativo = mesAtivo !== null && pontos[props.index ?? -1]?.mes === mesAtivo
                  return <circle key={`${s.chave}-${props.index}`} cx={props.cx} cy={props.cy} r={ativo ? 6 : 4}
                    fill={ativo ? s.cor : SUPERFICIE} stroke={s.cor} strokeWidth={2} />
                }}
                activeDot={{ r: 6, stroke: SUPERFICIE, strokeWidth: 2 }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
