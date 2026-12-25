# تشغيل التحديث الذاتي على الجهاز التاني (مرة واحدة فقط)

الفكرة: بعد الخطوة الواحدة دي، الجهاز التاني هيعمل بنفسه:

- يسحب آخر تحديث من GitHub (`origin/main`) قبل أي بناء أو إضافة محاضرة.
- يدمج المحاضرات الجديدة/المعدّلة/المحذوفة في النسخة الخام المحلية من غير ما يضيّع أي محاضرة مضافة على الجهاز الأول.
- يبني الموقع، ولو فيه محاضرات محلية لسه مش منشورة يرفعها تلقائيًا.
- يحدّث نسخ `publish-ready-site` والنسخة اللي جنب الفولدر لو موجودين.
- يشتغل تلقائيًا وقت تسجيل الدخول وكل ساعة طالما الجهاز شغال (مهمة Windows مجدولة باسم `EBR Lecture Library Self-Update`).

## المتطلبات

- **Node.js 18+** (البنا نفسه مش محتاج أي مكتبات إضافية).
- **Git** (لازم `site\` يكون clone من `https://github.com/dr-mfawzy/radiology-lecture-library.git`).
- اتصال إنترنت طبيعي (لو النت قطع، التحديث بيتخطى السحب ويكمّل محليًا بأمان).

## الطريقة الأسهل (أمر واحد)

افتح PowerShell جوّه فولدر المشروع (اللي فيه `build` و`site`)، وشغّل:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://dr-mfawzy.github.io/radiology-lecture-library/handoff/bootstrap.ps1 | iex"
```

الاسكربت هيعمل لوحده:

1. ينزّل آخر حزمة مشروع من الموقع الرسمي (`/handoff/EBR-Lecture-Library-project.zip`).
2. ينسخ أدوات البناء الجديدة و`update.cmd` والملفات المحدثة، مع الحفاظ على `site\.git` وعلى نسخة احتياطية من `build\backup\index.original.html` قبل أي حاجة، وكذلك `build\backup\catalog-sync-state.json` لو موجود. ولو الجهاز عليه نسخة قديمة من غير ملف الحالة ده، أول مزامنة بتضيف محاضرات GitHub الجديدة وتحتفظ بكل المحاضرات المحلية من غير ما تعتبرها محذوفة.
3. يتأكد إن `site\` repo git (ولو مش موجود وGit متاح بيعمل clone).
4. يسجّل مهمة التحديث الأوتوماتيكي (تسجيل الدخول + كل ساعة) ويشغّل أول تحديث.

> لو PowerShell منع تشغيل السكربت، نفس الأمر مكتوب بـ `-ExecutionPolicy Bypass` وهيعدّي من غير تغيير إعدادات الجهاز.

## طريقة بديلة (نسخة الحزمة + تشغيل يدوي)

1. انسخ آخر حزمة مشروع (مثل `EBR-Lecture-Library-project-2026-12-25.zip`) وافتحها فوق فولدر المشروع مع الحفاظ على `site\.git` (أو استخدم `site\handoff\bootstrap.ps1 -LocalZip "path\to.zip"`).
2. من PowerShell جوّه فولدر المشروع:

```powershell
.\update.cmd --install-task
```

## أوامر مفيدة بعد كده

| الأمر | وظيفته |
|---|---|
| `update.cmd` | تحديث يدوي فوري: سحب + دمج + بناء + نشر لو فيه جديد |
| `update.cmd --force` | إعادة بناء إجبارية ورفع لو الناتج اتغير |
| `update.cmd --no-push` | سحب + دمج + بناء محلي فقط بدون رفع |
| `update.cmd --task-status` | حالة المهمة المجدولة وآخر/التالي تشغيل |
| `update.cmd --remove-task` | إلغاء التحديث التلقائي |
| `update.cmd --help` | قائمة الخيارات |

- سجل التشغيل التلقائي: `build\self-update.log`.
- لو Node.js مش على PATH: السكربت بيدوّر عليه في الأماكن الشائعة (منها مكان Node بتاع DeepSeek Harness)، أو حدّد `set EBR_NODE=C:\path\to\node.exe` قبل تشغيل `update.cmd`.
- إضافة محاضرة جديدة بقى: `node build\add-lecture.mjs ...` ثم `update.cmd` — الأمر هيسحب آخر تحديث من GitHub أولًا ثم يبني وينشر.

## الأمان

- `bootstrap.ps1` بينزّل الحزمة من دومين الموقع الرسمي (`dr-mfawzy.github.io`) عبر HTTPS فقط.
- كل بيانات المشروع والموقع عامة أصلًا (مفيش أي مفاتيح أو أسرار داخل الحزمة أو السكربتات).
- السكربت لا يعمل git force-push ولا يحذف `.git`؛ المهمة المجدولة بتشتغل بصلاحيات المستخدم الحالي فقط.
- قبل أول تحديث يتم أخذ نسخة احتياطية من `build\backup\index.original.html` باسم `index.original.pre-bootstrap-<timestamp>.html`.
