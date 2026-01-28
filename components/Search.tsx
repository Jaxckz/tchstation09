
import React, { useState, useEffect, useRef } from 'react';
import { Search as SearchIcon, X, FileSearch, FileText, Calendar, ChevronRight, Copy, Check, FileDown, Loader2, ImageIcon, ArrowRight } from 'lucide-react';
import { db } from '../db';
import { LogEntry, OFFICE_AREAS } from '../types';
import { format, isWithinInterval, endOfDay } from 'date-fns';
import startOfDay from 'date-fns/startOfDay';

interface SearchProps {
  initialFilter: { category?: string, id?: number } | null;
  onClearFilter: () => void;
}

const Search: React.FC<SearchProps> = ({ initialFilter, onClearFilter }) => {
  const [query, setQuery] = useState('');
  const [selectedOffice, setSelectedOffice] = useState<string>('all');
  const [dateRange, setDateRange] = useState({
    start: format(startOfDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), 'yyyy-MM-dd'),
    end: format(endOfDay(new Date()), 'yyyy-MM-dd')
  });
  const [results, setResults] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const performSearch = async () => {
      const q = query.toLowerCase();
      const start = startOfDay(new Date(dateRange.start));
      const end = endOfDay(new Date(dateRange.end));

      const logs = await db.logs.toArray();
      const filtered = logs.filter(l => {
        const mQuery = !q || l.title.toLowerCase().includes(q) || l.content.toLowerCase().includes(q);
        const mOffice = selectedOffice === 'all' || l.officeArea === selectedOffice;
        const mDate = isWithinInterval(new Date(l.date), { start, end });
        return mQuery && mOffice && mDate;
      }).map(l => ({ ...l, type: 'log' }));

      setResults(filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    };
    performSearch();
  }, [query, selectedOffice, dateRange]);

  const generateWordHtml = async () => {
    let html = `
      <div style="font-family: 'SimSun', serif; width: 600px; margin: 0 auto; color: #1e293b;">
        <h1 style="text-align: center; color: #2563eb; border-bottom: 2px solid #2563eb; padding-bottom: 10px;">技术部运行保障报告</h1>
        <p style="text-align: right; font-size: 10px; color: #64748b;">报告生成时间: ${format(new Date(), 'yyyy-MM-dd HH:mm')}</p>
    `;

    for (const res of results) {
      html += `
        <div style="margin-top: 40px; border: 1px solid #e2e8f0; padding: 20px; border-radius: 10px;">
          <h2 style="margin: 0 0 10px 0; color: #1e293b;">${res.title}</h2>
          <div style="font-size: 12px; color: #64748b; margin-bottom: 15px;">
            <span>日期: ${format(new Date(res.date), 'yyyy-MM-dd')}</span> | 
            <span>区域: ${res.officeArea}</span> | 
            <span>作者: ${res.author}</span>
          </div>
      `;

      if (res.items && res.items.length > 0) {
        html += `
          <div style="margin-bottom: 20px;">
            <p style="font-weight: bold; margin-bottom: 8px; color: #2563eb;">■ 工作项清单：</p>
            <ul style="padding-left: 20px; list-style-type: square;">
              ${res.items.map((item: string) => `<li style="margin-bottom: 5px;">${item}</li>`).join('')}
            </ul>
          </div>
        `;
      }

      html += `
          <div style="background-color: #f8fafc; padding: 15px; border-radius: 5px; font-size: 13px; line-height: 1.6;">
            ${res.content.replace(/\n/g, '<br/>')}
          </div>
        </div>
      `;
    }
    html += `</div>`;
    return html;
  };

  const handleDownloadDoc = async () => {
    setIsExporting(true);
    try {
      const content = await generateWordHtml();
      const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'></head><body>";
      const footer = "</body></html>";
      const source = header + content + footer;
      const blob = new Blob(['\ufeff', source], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `保障报告_${format(new Date(), 'yyyyMMdd')}.doc`;
      link.click();
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = async () => {
    setIsExporting(true);
    try {
      const content = await generateWordHtml();
      const blob = new Blob([content], { type: 'text/html' });
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-32">
      <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl shadow-2xl space-y-6">
        <div className="relative">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-600" />
          <input type="text" placeholder="搜索关键字..." value={query} onChange={(e) => setQuery(e.target.value)} className="w-full pl-12 pr-4 py-4 bg-slate-950 border border-slate-800 rounded-2xl text-white outline-none focus:border-indigo-500" />
        </div>
        <div className="flex gap-4">
           <select value={selectedOffice} onChange={e => setSelectedOffice(e.target.value)} className="bg-slate-950 border border-slate-800 p-3 rounded-xl text-xs text-slate-400 outline-none">
              <option value="all">所有区域</option>
              {OFFICE_AREAS.map(o => <option key={o} value={o}>{o}</option>)}
           </select>
           <button onClick={handleDownloadDoc} disabled={isExporting} className="bg-indigo-600 text-white px-6 py-3 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-indigo-500 transition-all">
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />} WPS 格式下载
           </button>
           <button onClick={handleCopy} disabled={isExporting} className="bg-slate-800 text-slate-300 px-6 py-3 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-slate-700 transition-all">
              {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />} 复制排版
           </button>
        </div>
      </div>

      <div className="space-y-4">
        {results.map(res => (
          <div key={res.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-indigo-500/50 transition-all">
            <h4 className="text-white font-bold text-lg mb-2">{res.title}</h4>
            <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-4">
              {res.officeArea} • {format(new Date(res.date), 'yyyy-MM-dd')}
            </div>
            {res.items?.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-4">
                {res.items.map((item: string, i: number) => (
                  <div key={i} className="bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs text-slate-400">
                    ■ {item}
                  </div>
                ))}
              </div>
            )}
            <p className="text-sm text-slate-500 italic">{res.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Search;
