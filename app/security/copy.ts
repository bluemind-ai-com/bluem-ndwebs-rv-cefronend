import type { Locale } from "../../components/localization-provider";

export type SecurityGroupCopy = {
  title: string;
  paragraphs: string[];
  illustration?: "data" | "access" | "recovery";
};
type SecurityCopy = {
  eyebrow: string;
  title: string;
  description: string;
  groups: SecurityGroupCopy[];
  report: { title: string; paragraphs: string[]; contact: string };
};

// Only publish operational guarantees after the release gates in docs/security-readiness.md pass.
export const securityCopy: Record<Locale, SecurityCopy> = {
  en: {
    eyebrow: "Security",
    title: "Your website and project information",
    description: "Understand what to agree before sharing project files, arranging maintenance or ending a service, and how to report a security concern.",
    groups: [
      {
        title: "Your project files and privacy",
        illustration: "data",
        paragraphs: [
          "Before sharing private project files, contact our team to agree where they will be kept, who needs access and how they will be shared. Private file sharing with temporary links is not currently offered through this website.",
          "Your agreement should specify the website files and account access included at delivery, and whether a working copy is needed during maintenance. Do not send passwords, service keys or private files through the assistant or ordinary update messages. Ask our team to arrange a suitable way to transfer access.",
        ],
      },
      {
        title: "Access to your project information",
        illustration: "access",
        paragraphs: [
          "Contact our team to clarify who will manage your order and who will design and build your website. Share only the information needed for that work. Contact and billing details should not be shared with people who do not need them.",
          "Individual staff access, two-step verification and project-specific permissions still require completion before we can offer them as protection for every project. If responsibility for your project changes, contact us to review the access that needs to be removed or transferred.",
        ],
      },
      {
        title: "Backups and restoring your website",
        illustration: "recovery",
        paragraphs: [
          "A scheduled backup and restore service is not currently available as a standard feature. Before including it in your service, the files and data covered, backup frequency, retention period and restoration process need to be agreed and tested.",
          "Daily backups and a 30-day retention period are not active service commitments. Restoring a site may return it to the last available copy, so changes made after that copy can be lost. Contact our team to discuss the protection your project needs.",
        ],
      },
      {
        title: "Ending the service and removing our copy",
        paragraphs: [
          "Contact our team before ending a service or requesting deletion. The request needs an identity check and a handover plan covering your files, hosting, domain and connected accounts, including payment services where applicable. Access and ongoing services need to be coordinated so that your website is not interrupted unexpectedly.",
          "A cancellation request is not confirmation that files have been deleted. Delivery and receipt of the agreed files and access, removal of team access, and any necessary changes to shared credentials need to be confirmed separately.",
          "A fixed deletion deadline is not currently offered. Ask for a written schedule covering working copies, the expiry of any backups, and order or invoice records that must be kept separately. A deletion confirmation should state what was removed, what remains, why and, where possible, until when.",
        ],
      },
    ],
    report: {
      title: "Report a security concern",
      paragraphs: ["If you notice a security issue affecting the website or your project information, contact us at the email address below. Include the page URL, a description and the time it happened. Do not include passwords, payment-card details or service keys."],
      contact: "Contact Us",
    },
  },
  sv: {
    eyebrow: "Säkerhet",
    title: "Din webbplats och dina projektuppgifter",
    description: "Läs om vad som behöver avtalas innan du delar projektfiler, ordnar underhåll eller avslutar en tjänst, och hur du rapporterar ett säkerhetsproblem.",
    groups: [
      {
        title: "Dina projektfiler och deras integritet",
        illustration: "data",
        paragraphs: [
          "Kontakta vårt team innan du delar privata projektfiler för att komma överens om var de ska lagras, vem som behöver åtkomst och hur de ska delas. Privat fildelning med tillfälliga länkar erbjuds för närvarande inte via den här webbplatsen.",
          "Ditt avtal bör ange vilka webbplatsfiler och kontobehörigheter som ingår vid leverans och om en arbetskopia behövs under underhållsperioden. Skicka inte lösenord, tjänstenycklar eller privata filer via assistenten eller vanliga uppdateringsmeddelanden. Be vårt team ordna ett lämpligt sätt att överföra åtkomst.",
        ],
      },
      {
        title: "Åtkomst till dina projektuppgifter",
        illustration: "access",
        paragraphs: [
          "Kontakta vårt team för att klargöra vem som hanterar din beställning och vem som designar och bygger webbplatsen. Dela bara den information som behövs för arbetet. Kontakt- och fakturauppgifter bör inte delas med personer som inte behöver dem.",
          "Individuell personalåtkomst, tvåstegsverifiering och projektspecifika behörigheter behöver fortfarande färdigställas innan vi kan erbjuda dem som skydd för varje projekt. Om ansvaret för ditt projekt förändras, kontakta oss för att gå igenom vilken åtkomst som behöver tas bort eller överföras.",
        ],
      },
      {
        title: "Säkerhetskopiering och återställning",
        illustration: "recovery",
        paragraphs: [
          "Schemalagd säkerhetskopiering och återställning erbjuds för närvarande inte som standard. Innan tjänsten ingår behöver vi komma överens om och testa vilka filer och data som omfattas, kopieringsfrekvens, lagringstid och återställningsprocess.",
          "Dagliga säkerhetskopior och 30 dagars lagring är inte aktiva tjänstelöften. En återställning kan återföra webbplatsen till den senaste tillgängliga kopian, så senare ändringar kan gå förlorade. Kontakta vårt team för att diskutera vilket skydd ditt projekt behöver.",
        ],
      },
      {
        title: "Avsluta tjänsten och radera vår kopia",
        paragraphs: [
          "Kontakta vårt team innan du avslutar en tjänst eller begär radering. Begäran behöver en identitetskontroll och en överlämningsplan för filer, hosting, domän och anslutna konton, inklusive betaltjänster där det är aktuellt. Åtkomst och löpande tjänster behöver samordnas så att webbplatsen inte avbryts oväntat.",
          "En uppsägning är inte en bekräftelse på att filer har raderats. Leverans och mottagande av avtalade filer och behörigheter, borttagning av teamets åtkomst och eventuella ändringar av delade inloggningsuppgifter behöver bekräftas separat.",
          "Vi erbjuder för närvarande ingen fast tidsfrist för radering. Be om en skriftlig tidsplan för arbetskopior, när eventuella säkerhetskopior upphör att finnas kvar och de beställnings- eller fakturauppgifter som måste sparas separat. En raderingsbekräftelse bör ange vad som tagits bort, vad som finns kvar, varför och om möjligt hur länge.",
        ],
      },
    ],
    report: {
      title: "Rapportera ett säkerhetsproblem",
      paragraphs: ["Om du upptäcker ett säkerhetsproblem som påverkar webbplatsen eller dina projektuppgifter, kontakta oss via e-postadressen nedan. Ange sidans URL, en beskrivning och tidpunkten. Skicka inte lösenord, kortuppgifter eller tjänstenycklar."],
      contact: "Kontakta oss",
    },
  },
  ar: {
    eyebrow: "الأمان",
    title: "موقعك ومعلومات مشروعك",
    description: "تعرّف على ما ينبغي الاتفاق عليه قبل مشاركة ملفات مشروعك أو ترتيب الصيانة أو إنهاء الخدمة، وعلى طريقة الإبلاغ عن مشكلة أمنية.",
    groups: [
      {
        title: "ملفات مشروعك وخصوصيتها",
        illustration: "data",
        paragraphs: [
          "قبل مشاركة ملفات مشروعك الخاصة، تواصل مع فريقنا للاتفاق على مكان حفظها، ومن يحتاج إلى الوصول إليها، وطريقة مشاركتها. مشاركة الملفات الخاصة بروابط مؤقتة ليست متاحة حالياً عبر هذا الموقع.",
          "ينبغي أن يحدّد اتفاقك ملفات الموقع وبيانات الوصول المشمولة بالتسليم، وما إذا كانت الصيانة تحتاج إلى الاحتفاظ بنسخة عمل. لا ترسل كلمات السر أو مفاتيح الخدمات أو الملفات الخاصة عبر المساعد أو رسائل التحديث العادية. اطلب من فريقنا ترتيب وسيلة مناسبة لنقل الوصول.",
        ],
      },
      {
        title: "الوصول إلى معلومات مشروعك",
        illustration: "access",
        paragraphs: [
          "تواصل مع فريقنا لتوضيح من سيتابع طلبك ومن سيتولى تصميم موقعك وتطويره. شارك المعلومات اللازمة لهذا العمل فقط. لا ينبغي مشاركة بيانات التواصل والفواتير مع أشخاص لا يحتاجون إليها.",
          "ما زال الوصول الفردي للموظفين والتحقق بخطوتين والصلاحيات الخاصة بكل مشروع يحتاج إلى استكمال قبل تقديمه كحماية لكل المشاريع. إذا تغيّرت مسؤوليات العمل على مشروعك، تواصل معنا لمراجعة الوصول الذي يحتاج إلى إلغاء أو نقل.",
        ],
      },
      {
        title: "النسخ الاحتياطية واستعادة الموقع",
        illustration: "recovery",
        paragraphs: [
          "خدمة النسخ الاحتياطي المجدول والاستعادة ليست متاحة حالياً كميزة افتراضية. قبل تضمينها في خدمتك، يلزم الاتفاق على الملفات والبيانات المشمولة، وتكرار النسخ، ومدة الاحتفاظ، وطريقة الاستعادة واختبارها.",
          "النسخ اليومية والاحتفاظ لمدة 30 يوماً ليسا التزاماً مفعّلاً للخدمة. قد تعيد الاستعادة الموقع إلى آخر نسخة متاحة، وبالتالي قد تُفقد التغييرات اللاحقة لها. تواصل مع فريقنا لمناقشة الحماية التي يحتاجها مشروعك.",
        ],
      },
      {
        title: "إنهاء الخدمة وحذف نسختنا",
        paragraphs: [
          "تواصل مع فريقنا قبل إنهاء الخدمة أو طلب الحذف. يحتاج الطلب إلى التحقق من الهوية وخطة تسليم تشمل الملفات والاستضافة والدومين والحسابات المرتبطة، بما فيها خدمات الدفع عند انطباق ذلك. يلزم تنسيق الوصول والخدمات المستمرة حتى لا يتوقف موقعك بشكل غير متوقّع.",
          "طلب إلغاء الخدمة ليس تأكيداً لحذف الملفات. ينبغي تأكيد تسليم الملفات وبيانات الوصول المتفق عليها واستلامها، وإزالة وصول الفريق، وأي تغيير لازم لبيانات الوصول المشتركة، بشكل منفصل.",
          "لا نقدّم حالياً مهلة حذف ثابتة. اطلب جدولاً مكتوباً يشمل نسخ العمل، وموعد انتهاء أي نسخ احتياطية، وسجلات الطلب والفواتير التي يجب الاحتفاظ بها بشكل منفصل. ينبغي أن يوضّح تأكيد الحذف ما أُزيل وما بقي، وسبب بقائه وموعد حذفه إن أمكن.",
        ],
      },
    ],
    report: {
      title: "الإبلاغ عن مشكلة أمنية",
      paragraphs: ["إذا لاحظت مشكلة تتعلق بأمان الموقع أو معلومات مشروعك، تواصل معنا عبر البريد الإلكتروني أدناه. أرسل رابط الصفحة ووصف المشكلة ووقت حدوثها، دون تضمين كلمات سر أو بيانات بطاقة دفع أو مفاتيح خدمات."],
      contact: "تواصل معنا",
    },
  },
};
