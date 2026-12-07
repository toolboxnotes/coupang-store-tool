// 광고센터 「광고 보고서」 자동 불러오기 (광고센터 페이지 안에서 실행, 로그인 쿠키 사용)
// 2026-12 확인: 목록 = POST /marketing-reporting/v2/graphql (reportList), 파일 = GET /marketing-reporting/v2/api/excel-report?id=
// 읽기만 함 — 보고서 생성(requestReport)·예약(createReportSchedule)은 호출하지 않음.

// 1) 최근 보고서 목록 (매출 성장 광고 = PA)
export async function adsReportListInPage({ duration = 30, pageSize = 30 } = {}) {
  const q = `query ($reportType: ReportType!, $page: Int!, $pageSize: Int!, $duration: Int!, $only: Boolean) {
    reportList(data: { reportType: $reportType, page: $page, pageSize: $pageSize, duration: $duration, onlyScheduledReport: $only }) {
      total reports { id requestDate startDate endDate reportType dateGroup granularity excludeIfNoClickCount
        campaignName campaignCount status isLargeReport schedule { title scheduleType createDay expireAt } } } }`;
  try {
    const r = await fetch('/marketing-reporting/v2/graphql', {
      method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: q, variables: { reportType: 'PA', page: 1, pageSize, duration, only: false } }),
    });
    if (r.status === 401 || r.status === 403) return { error: r.status === 403 ? 'BLOCKED' : 'ADS_AUTH' };
    if (r.status === 429) return { error: 'BLOCKED' };
    if (!r.ok) return { error: 'API' };
    const j = await r.json();
    if (j.errors && !(j.data && j.data.reportList)) return { error: 'API', message: String(j.errors[0] && j.errors[0].message || '') };
    return { reports: (j.data.reportList.reports || []) };
  } catch (e) { return { error: 'NETWORK' }; }
}

// 2) 보고서 파일(xlsx) → base64 로 돌려줌 (PC에 저장하지 않음)
export async function adsReportFileInPage({ id, maxBytes = 30 * 1024 * 1024 }) {
  try {
    const r = await fetch('/marketing-reporting/v2/api/excel-report?id=' + encodeURIComponent(id), { credentials: 'include' });
    if (r.status === 403 || r.status === 429) return { error: 'BLOCKED' };
    if (!r.ok) return { error: 'API' };
    const buf = new Uint8Array(await r.arrayBuffer());
    if (!buf.length) return { error: 'EMPTY' };
    if (buf.length > maxBytes) return { error: 'TOO_LARGE', bytes: buf.length };
    let fileName = '';
    const cd = r.headers.get('content-disposition') || '';
    const m = cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="?([^";]+)"?/i);
    if (m) { try { fileName = decodeURIComponent(m[1]); } catch (e) { fileName = m[1]; } }
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { b64: btoa(bin), bytes: buf.length, fileName };
  } catch (e) { return { error: 'NETWORK' }; }
}
