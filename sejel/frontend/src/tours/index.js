// Guided tour definitions — data-driven, no external library.
//
// Steps target `[data-tour="<key>"]` attributes so the tour survives layout and
// style changes. A step marked `optional` is silently skipped when its target is
// not on screen (role-dependent UI such as «إقفال اليوم» or the deposit-balance
// card for company users).
//
// Arabic text is written for older, non-technical operators: short sentences,
// plain words, no jargon.

export const TOURS = {
  simple: {
    key: 'simple',
    label: 'الجولة التعريفية',
    route: '/simple',
    steps: [
      {
        target: null,
        title: 'مرحباً بك في سجل',
        body: 'سنتعرف في دقيقة واحدة على الشاشة التي تستخدمها كل يوم. اضغط «التالي» للانتقال، أو «تخطّي الجولة» في أي وقت.',
      },
      {
        target: 'simple-close-day',
        optional: true,
        title: 'إقفال اليوم',
        body: 'بعد تسجيل كل القراءات، اضغط هذا الزر لإقفال اليوم. يظهر فقط لمن يملك صلاحية الإقفال.',
      },
      {
        target: 'simple-actions',
        title: 'أزرار العمل اليومي',
        body: 'هذه أربع أزرار كبيرة. من هنا تبدأ كل مهمة: توريد وقود، قراءات المضخات، الإيرادات، وقراءة الخزان.',
      },
      {
        target: 'simple-nav-readings',
        placement: 'bottom',
        title: 'قراءات المضخات',
        body: 'اضغط هنا لتسجيل قراءة كل مسدس في نهاية اليوم. النظام يحسب اللترات تلقائياً.',
      },
      {
        target: 'simple-nav-income',
        placement: 'bottom',
        title: 'الإيرادات',
        body: 'سجّل هنا ما استلمته: النقد، القسائم، والدفع الإلكتروني.',
      },
      {
        target: 'simple-today',
        title: 'ملخص اليوم',
        body: 'هنا ترى حصيلة اليوم: كم قراءة سُجّلت، كم لتراً بِيع، وكم إيراداً دخل.',
      },
      {
        target: 'simple-tanks',
        optional: true,
        title: 'الخزانات',
        body: 'مستوى كل خزان أمامك. إذا نقص الخزان يظهر بالأحمر حتى تعرف أن الوقت حان لطلب وقود.',
      },
      {
        target: 'simple-tour-button',
        optional: true,
        placement: 'bottom',
        title: 'إعادة الجولة في أي وقت',
        body: 'اضغط «جولة» في الأعلى لعرض هذا الشرح مرة أخرى متى احتجت إليه.',
      },
      {
        target: 'simple-manager-mode',
        optional: true,
        placement: 'top',
        title: 'الوضع الكامل للمدير',
        body: 'هذا الزر يفتح الشاشات المتقدمة، ومنها إدخال عدة شحنات دفعة واحدة وسجل رصيد الودائع. أنهينا الجولة — بالتوفيق!',
        last: true,
      },
    ],
  },

  dashboard: {
    key: 'dashboard',
    label: 'جولة لوحة التحكم',
    route: '/',
    steps: [
      {
        target: null,
        title: 'جولة سريعة في لوحة التحكم',
        body: 'سنتعرف على أهم ما في هذه الشاشة. يمكنك التخطي في أي وقت أو إعادة الجولة من القائمة الجانبية.',
      },
      {
        target: 'tour-button',
        optional: true,
        placement: 'bottom',
        title: 'الجولة متاحة في أي وقت',
        body: 'هذا الزر يعيد تشغيل الجولة كلما احتجت إليها — ليست مرتبطة بأول دخول فقط.',
      },
      {
        target: 'station-selector',
        placement: 'left',
        title: 'المحطة الحالية',
        body: 'كل شاشة تعمل على المحطة المختارة هنا. غيّرها من هذه القائمة.',
      },
      {
        target: 'nav',
        placement: 'left',
        title: 'القائمة الجانبية',
        body: 'كل أقسام النظام هنا: العمليات، المالية، المخزون، التقارير، والإعدادات، و«دليل الاستخدام» و«الجولة التعريفية» للمساعدة.',
      },
      {
        target: 'dashboard-balance',
        optional: true,
        title: 'رصيد الوديعة المتبقي',
        body: 'رصيد وديعتك ناقص قيمة الشحنات المُستلمة: يُخصم تلقائياً عند الاستلام فقط، والشحنات المجدولة لا تُخصم. اضغط «عرض السجل» لرؤية كل حركة.',
      },
      {
        target: 'dashboard-bulk-shipment',
        optional: true,
        title: 'عدة شحنات في يوم واحد',
        body: 'عند وصول أكثر من شحنة في اليوم نفسه، اضغط هنا لتسجيلها كلها دفعة واحدة في نموذج واحد.',
      },
      {
        target: 'dashboard-primary',
        title: 'الخطوة المطلوبة الآن',
        body: 'هذا الزر يتغير حسب حالة اليوم، ليدلّك على المطلوب منك مباشرة.',
      },
      {
        target: 'dashboard-kpis',
        title: 'أرقام اليوم',
        body: 'اللترات، المبيعات المتوقعة، التحصيل، والفرق. كل الأرقام من المستندات المسجلة، والنظام لا يخترع أرقاماً.',
      },
      {
        target: 'dashboard-map',
        title: 'خريطة المحطة',
        body: 'اضغط أي جزيرة أو مضخة أو مسدس لعرض تفاصيله.',
      },
      {
        target: 'dashboard-tanks',
        title: 'الخزانات',
        body: 'نسبة الامتلاء لكل خزان، والتنبيه يظهر تلقائياً عند انخفاض المستوى.',
      },
      {
        target: 'dashboard-alerts',
        placement: 'left',
        title: 'التنبيهات',
        body: 'ما يحتاج تدخلاً يظهر هنا: شحنات قادمة، قراءات ناقصة، أو خزان منخفض.',
        last: true,
      },
    ],
  },
}

export const DONE_KEY = (tourKey) => `sejel-tour-done:${tourKey}`
