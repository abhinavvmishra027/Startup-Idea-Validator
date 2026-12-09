import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import type { ValidatorDatabase } from '../../types/validator';

interface ValidationChartsProps {
  db: ValidatorDatabase;
}

export function ValidationCharts({ db }: ValidationChartsProps) {
  const { isDark } = useTheme();

  const statusColors: Record<string, string> = {
    'Not tested': isDark ? '#8CB8EF' : '#A69AEF',
    Testing: isDark ? '#A99AF5' : '#7865D9',
    'Supported by evidence': '#70B99A',
    'Challenged by evidence': '#E9B96D',
  };

  const gridStroke = isDark ? '#37364C' : '#EBEAF5';
  const tickColor = isDark ? '#B0ADC5' : '#77758D';
  const tooltipStyle = {
    borderRadius: '16px',
    border: `1px solid ${isDark ? '#37364C' : '#EBEAF5'}`,
    backgroundColor: isDark ? '#252539' : '#FFFFFF',
    color: isDark ? '#F3F0FF' : '#25243A',
    boxShadow: isDark
      ? '0 10px 24px rgba(5,5,12,0.55)'
      : '0 8px 20px rgba(120,101,217,0.12)',
    fontSize: '12px',
  };

  const ideaActivityData = db.ideas.slice(0, 6).map((idea) => ({
    name: idea.name.length > 16 ? `${idea.name.slice(0, 15)}…` : idea.name,
    Assumptions: db.validations.filter((v) => v.ideaId === idea.id).length,
    Interviews: db.interviews.filter((i) => i.ideaId === idea.id).length,
    Competitors: db.competitors.filter((c) => c.ideaId === idea.id).length,
  }));

  const statusCounts = [
    {
      name: 'Not tested',
      value: db.validations.filter((v) => v.status === 'Not tested').length,
    },
    {
      name: 'Testing',
      value: db.validations.filter((v) => v.status === 'Testing').length,
    },
    {
      name: 'Supported by evidence',
      value: db.validations.filter((v) => v.status === 'Supported by evidence').length,
    },
    {
      name: 'Challenged by evidence',
      value: db.validations.filter((v) => v.status === 'Challenged by evidence').length,
    },
  ].filter((item) => item.value > 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Bar Chart: Activity per Startup Idea */}
      <div className="lg:col-span-7 clay-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#25243A]">
              Validation Depth by Idea
            </h3>
            <p className="text-xs text-[#77758D]">
              Actual logged assumptions, interviews, and competitor entries per idea
            </p>
          </div>
        </div>

        {ideaActivityData.length === 0 ? (
          <div className="clay-inset h-56 flex items-center justify-center text-sm text-[#77758D]">
            Add a startup idea to inspect validation coverage.
          </div>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ideaActivityData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(169, 154, 245, 0.1)' : 'rgba(120, 101, 217, 0.08)' }}
                  contentStyle={tooltipStyle}
                  itemStyle={{ color: isDark ? '#F3F0FF' : '#25243A' }}
                  labelStyle={{ color: isDark ? '#A99AF5' : '#7865D9', fontWeight: 600 }}
                />
                <Bar
                  dataKey="Assumptions"
                  fill={isDark ? '#A99AF5' : '#7865D9'}
                  radius={[6, 6, 6, 6]}
                />
                <Bar dataKey="Interviews" fill="#70B99A" radius={[6, 6, 6, 6]} />
                <Bar
                  dataKey="Competitors"
                  fill={isDark ? '#8CB8EF' : '#B9D9F5'}
                  radius={[6, 6, 6, 6]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Donut Chart: Assumption Evidence Breakdown */}
      <div className="lg:col-span-5 clay-card p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-[#25243A]">
            Assumption Evidence Breakdown
          </h3>
          <p className="text-xs text-[#77758D]">
            Distribution across all tracked assumptions
          </p>
        </div>

        {statusCounts.length === 0 ? (
          <div className="clay-inset h-56 flex items-center justify-center text-sm text-[#77758D]">
            No assumptions documented yet.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusCounts}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={72}
                    paddingAngle={4}
                  >
                    {statusCounts.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={statusColors[entry.name] ?? '#A69AEF'}
                        stroke={isDark ? '#252539' : '#FFFFFF'}
                        strokeWidth={2}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: isDark ? '#F3F0FF' : '#25243A' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {statusCounts.map((item) => (
                <div key={item.name} className="clay-inset px-3 py-1.5 flex items-center justify-between gap-2">
                  <span className="truncate text-[#25243A]">{item.name}</span>
                  <span className="font-mono font-semibold text-[#7865D9] tabular-nums">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
