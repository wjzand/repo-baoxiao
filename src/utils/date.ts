import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import relativeTime from 'dayjs/plugin/relativeTime';
import isBetween from 'dayjs/plugin/isBetween';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';

dayjs.locale('zh-cn');
dayjs.extend(relativeTime);
dayjs.extend(isBetween);
dayjs.extend(quarterOfYear);

export const formatDate = (date: string | Date | undefined, format: string = 'YYYY-MM-DD'): string => {
  if (!date) return '-';
  return dayjs(date).format(format);
};

export const formatDateTime = (date: string | Date | undefined, format: string = 'YYYY-MM-DD HH:mm:ss'): string => {
  if (!date) return '-';
  return dayjs(date).format(format);
};

export const formatRelativeTime = (date: string | Date | undefined): string => {
  if (!date) return '-';
  return dayjs(date).fromNow();
};

export const getCurrentMonthStart = (): string => {
  return dayjs().startOf('month').format('YYYY-MM-DD');
};

export const getCurrentMonthEnd = (): string => {
  return dayjs().endOf('month').format('YYYY-MM-DD');
};

export const getCurrentYear = (): number => {
  return dayjs().year();
};

export const getCurrentQuarter = (): number => {
  return dayjs().quarter();
};

export const getMonthRange = (months: number): [string, string] => {
  const end = dayjs().endOf('month');
  const start = end.subtract(months - 1, 'month').startOf('month');
  return [start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD')];
};

export const getQuarterMonths = (quarter: number): [number, number] => {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = quarter * 3;
  return [startMonth, endMonth];
};

export const isOverdue = (date: string | Date, hours: number = 48): boolean => {
  const now = dayjs();
  const target = dayjs(date);
  return now.diff(target, 'hour') > hours;
};

export const getRemainingHours = (date: string | Date, hours: number = 48): number => {
  const now = dayjs();
  const target = dayjs(date).add(hours, 'hour');
  return target.diff(now, 'hour');
};

export const getMonthLabels = (months: number): string[] => {
  const labels: string[] = [];
  const now = dayjs();
  for (let i = months - 1; i >= 0; i--) {
    labels.push(now.subtract(i, 'month').format('M月'));
  }
  return labels;
};

export const getDaysInMonth = (year: number, month: number): number => {
  return dayjs(`${year}-${month}`).daysInMonth();
};

export const isToday = (date: string | Date): boolean => {
  return dayjs(date).isSame(dayjs(), 'day');
};

export const isThisMonth = (date: string | Date): boolean => {
  return dayjs(date).isSame(dayjs(), 'month');
};

export const isThisYear = (date: string | Date): boolean => {
  return dayjs(date).isSame(dayjs(), 'year');
};

export default dayjs;
