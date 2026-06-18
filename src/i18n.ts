export type Lang = 'en' | 'ar'

export const STR: Record<Lang, Record<string, string>> = {
  en: {
    appTitle: 'Raft Consensus',
    appSubtitle: 'Live Cluster Visualizer',
    tagline:
      'Leader election · heartbeats · log replication · majority commit · partition recovery',

    status: 'Status',
    healthy: 'Healthy',
    partitioned: 'Partitioned',
    term: 'Term',
    leader: 'Leader',
    none: 'none',
    quorum: 'Quorum',
    committed: 'Committed',
    servers: 'Servers',

    roleFollower: 'Follower',
    roleCandidate: 'Candidate',
    roleLeader: 'Leader',
    dead: 'Down',

    controls: 'Control board',
    play: 'Play',
    pause: 'Pause',
    speedLabel: 'Speed',
    commandPlaceholder: 'e.g.  SET x 10',
    submitCmd: 'Append',
    randomCmd: 'Random write',
    killLeader: 'Crash leader',
    partition: 'Split network',
    heal: 'Heal network',
    addServer: 'Add server',
    removeServer: 'Remove server',
    reset: 'Reset',
    clickHint: 'Tip: click any server to crash or revive it.',

    legend: 'Legend',
    legHeartbeat: 'AppendEntries / heartbeat',
    legVoteReq: 'RequestVote',
    legVoteGrant: 'Vote / ack granted',
    legReply: 'Rejected reply',

    sectionCluster: 'Cluster',
    sectionStateMachine: 'Replicated state machine',
    sectionLogs: 'Replicated logs',
    sectionEvents: 'Event timeline',
    sectionAbout: 'How it works',
    sectionSpecs: 'Lab criteria coverage',

    smEmpty: 'No entries committed yet. Append a command while a leader is up.',
    smApplied: 'applied entries',
    logCommitted: 'committed',
    logUncommitted: 'in-flight',
    eventsEmpty: 'Waiting for the first election…',

    specsNote:
      'Every graded criterion from tasks CS-1 and BE-5 is implemented in src/services and observable live below.',

    aboutTitle: 'What you are looking at',
    footerNote: 'Distributed Systems Lab — Raft consensus implementation',
    authorBy: 'By',
    authorName: 'Al-Muayyad Ismail Shween',
  },
  ar: {
    appTitle: 'توافُق Raft',
    appSubtitle: 'عارض الكلستر الحيّ',
    tagline: 'انتخاب القائد · نبضات · تكرار السجل · الاعتماد بالأغلبية · التعافي من الانقسام',

    status: 'الحالة',
    healthy: 'سليم',
    partitioned: 'منقسم',
    term: 'الفترة',
    leader: 'القائد',
    none: 'لا يوجد',
    quorum: 'النصاب',
    committed: 'المعتمَد',
    servers: 'المخدمات',

    roleFollower: 'تابع',
    roleCandidate: 'مرشّح',
    roleLeader: 'قائد',
    dead: 'معطّل',

    controls: 'لوحة التحكّم',
    play: 'تشغيل',
    pause: 'إيقاف',
    speedLabel: 'السرعة',
    commandPlaceholder: 'مثال:  SET x 10',
    submitCmd: 'إضافة',
    randomCmd: 'كتابة عشوائية',
    killLeader: 'أعطِب القائد',
    partition: 'اقسم الشبكة',
    heal: 'اشفِ الشبكة',
    addServer: 'أضف مخدّم',
    removeServer: 'احذف مخدّم',
    reset: 'تصفير',
    clickHint: 'تلميح: اضغط أي مخدّم لإعطابه أو إحيائه.',

    legend: 'الدليل',
    legHeartbeat: 'AppendEntries / نبضة',
    legVoteReq: 'طلب تصويت',
    legVoteGrant: 'تصويت / تأكيد مقبول',
    legReply: 'ردّ مرفوض',

    sectionCluster: 'الكلستر',
    sectionStateMachine: 'آلة الحالة المتكرّرة',
    sectionLogs: 'السجلّات المتكرّرة',
    sectionEvents: 'الخط الزمني للأحداث',
    sectionAbout: 'كيف يعمل',
    sectionSpecs: 'تغطية معايير المختبر',

    smEmpty: 'لا توجد سجلات معتمدة بعد. أضف أمراً أثناء وجود قائد.',
    smApplied: 'سجلات مطبّقة',
    logCommitted: 'معتمد',
    logUncommitted: 'قيد النقل',
    eventsEmpty: 'بانتظار أول انتخاب…',

    specsNote:
      'كل معيار تقييم من المهمتين CS-1 و BE-5 مُنفّذ في src/services ويمكن ملاحظته حيّاً بالأسفل.',

    aboutTitle: 'ماذا ترى هنا',
    footerNote: 'مختبر الأنظمة الموزّعة — تنفيذ توافُق Raft',
    authorBy: 'إعداد:',
    authorName: 'المؤيد اسماعيل شوين',
  },
}

export function dirOf(lang: Lang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr'
}
