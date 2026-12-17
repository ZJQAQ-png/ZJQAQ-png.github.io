// 优先使用 HTTPS；国际销售按用户指定使用下列 HTTP 根入口。禁止放入模型 API Key 或业务数据。
// 留空时展示“待接入”，不会跳转到 localhost 或模拟页面。
window.PORTAL_CONFIG = {
  procurement: 'https://procurement.43-161-251-29.sslip.io/',
  research: 'https://research.43-161-251-29.sslip.io/',
  quality: 'https://quality.43-161-251-29.sslip.io/',
  sales: 'http://sales.cnb.qingcloud.js.cn:10189/'
};
