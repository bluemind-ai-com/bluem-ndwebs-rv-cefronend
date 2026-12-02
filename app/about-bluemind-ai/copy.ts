import type { Locale } from "../../components/localization-provider";

type LearnMoreCopy = {
  back: string;
  subtitle: string;
  intro: string;
  careLink: string;
  emailLink: string;
  sections: { id: "help" | "information"; title: string; paragraphs: string[] }[];
};

// Current-capability copy only. See docs/learn-more-readiness.md before adding
// guarantees about retention, order confirmation, payments or deletion.
export const learnMoreCopy: Record<Locale, LearnMoreCopy> = {
  en: {
    back: "Back to homepage",
    subtitle: "Plan your website with BlueMind AI.",
    intro: "BlueMind AI helps you organise your website idea, understand the available options and prepare your request step by step. It suggests what may suit your project, while the final decision stays with you. You can always contact our team directly by email if you prefer.",
    careLink: "Explore BlueMind Care",
    emailLink: "Email our team",
    sections: [
      {
        id: "help", title: "How can BlueMind AI help me?",
        paragraphs: [
          "Start by describing your website idea and your business. Ask BlueMind AI to help you identify the pages and features you need, explore colours and content layouts, and compare the packages on our website. Ask why it recommends an option so you can make your own choice. Confirm prices and service details with our team before agreeing to a project.",
          "You can ask the assistant to summarise the requirements and services you have discussed, then review and edit that summary. Sending a confirmed request to our team from inside the chat is not currently available. Contact our team to agree on the scope, cost and next steps. The assistant helps with planning; our team designs, builds and delivers your website.",
          "Payment and invoice issuance through the assistant are not currently available. Contact our team to confirm which payment methods are available for your request. Do not treat a test payment as payment for your project.",
          "For support after launch, explore the three BlueMind Care plans: Essential, Plus and Pro. Their current descriptions explain the website updates, maintenance and support included. Compare them with your project's needs and the changes you expect to make, then confirm availability and terms with our team. The final choice is yours.",
        ],
      },
      {
        id: "information", title: "How does BlueMind AI handle my information?",
        paragraphs: [
          "BlueMind AI uses what you share in the conversation to understand your idea and help you prepare your request. Conversations may be retained so you can return to them. Share only the information needed to plan your website, and avoid unnecessary sensitive details.",
          "Chat history and order details are separate. A message in the chat does not, by itself, confirm an order. Deleting a conversation does not mean that details of an order you have submitted have also been deleted. Contact our team if you have questions about your information or want to request its deletion. A deletion request is not complete until our team confirms that it has been carried out.",
          "Do not enter your card number or security code in the conversation. When a payment method is available for your order, use the designated payment page. For now, send questions about your information and deletion requests directly to our team by email; do not rely on a chat reply as confirmation that a request has been submitted or completed.",
        ],
      },
    ],
  },
  ar: {
    back: "العودة إلى الصفحة الرئيسية",
    subtitle: "خطّط لموقعك مع BlueMind AI.",
    intro: "BlueMind AI يساعدك على ترتيب فكرة موقعك، فهم الخيارات المتاحة وتجهيز طلبك خطوة بخطوة. يقترح عليك ما يناسب مشروعك، ويبقى القرار النهائي لك. ويمكنك دائماً التواصل مع فريقنا مباشرة عبر البريد الإلكتروني إذا كنت تفضّل ذلك.",
    careLink: "تعرّف على BlueMind Care",
    emailLink: "راسل فريقنا بالبريد الإلكتروني",
    sections: [
      {
        id: "help", title: "كيف يساعدني BlueMind AI؟",
        paragraphs: [
          "ابدأ بشرح فكرة موقعك وطبيعة مشروعك. اطلب من BlueMind AI مساعدتك على تحديد الصفحات والمميزات التي تحتاجها، واستكشاف الألوان وترتيب المحتوى ومقارنة الباقات المعروضة على موقعنا. اسأله عن أسباب اقتراحاته حتى تختار بنفسك ما يناسبك. أكّد الأسعار وتفاصيل الخدمة مع فريقنا قبل الاتفاق على المشروع.",
          "يمكنك أن تطلب من المساعد تلخيص المتطلبات والخدمات التي ناقشتها، ثم مراجعة الملخص وتعديله. إرسال طلب مؤكّد إلى فريقنا من داخل المحادثة غير متاح حالياً. تواصل مع فريقنا للاتفاق على نطاق العمل والتكلفة والخطوات التالية. يساعدك المساعد في التخطيط، بينما يتولى فريقنا تصميم الموقع وبرمجته وتسليمه.",
          "الدفع وإصدار الفواتير عبر المساعد غير متاحين حالياً. تواصل مع فريقنا للتأكد من طرق الدفع المتاحة لطلبك، ولا تعتبر أي عملية دفع تجريبية تسديداً لتكلفة مشروعك.",
          "للعناية بموقعك بعد إطلاقه، تعرّف على اشتراكات BlueMind Care الثلاثة: Essential وPlus وPro. توضّح أوصافها الحالية خدمات التحديث والصيانة والدعم المشمولة. قارنها باحتياجات مشروعك وحجم التعديلات المتوقعة، ثم أكّد التوفر والشروط مع فريقنا. الاختيار النهائي لك.",
        ],
      },
      {
        id: "information", title: "كيف يتعامل BlueMind AI مع معلوماتي؟",
        paragraphs: [
          "يستخدم BlueMind AI المعلومات التي تشاركها أثناء المحادثة لفهم فكرتك ومساعدتك على تجهيز الطلب. قد يُحتفظ بالمحادثات لتتمكن من العودة إليها. شارك المعلومات اللازمة لتخطيط موقعك فقط، وتجنّب التفاصيل الحساسة غير الضرورية.",
          "سجل الدردشة وتفاصيل الطلب أمران منفصلان. إرسال رسالة داخل المحادثة لا يعني بحد ذاته تأكيد طلب، وحذف محادثة لا يعني حذف تفاصيل طلب سبق أن أرسلته. تواصل مع فريقنا إذا كان لديك سؤال عن معلوماتك أو رغبت في طلب حذفها. لا يُعدّ طلب الحذف مكتملاً إلا بعد تأكيد الفريق تنفيذه.",
          "لا تكتب رقم بطاقتك أو رمز الأمان داخل المحادثة. عندما تتاح طريقة دفع لطلبك، استخدم صفحة الدفع المخصّصة. حالياً، أرسل أسئلتك عن معلوماتك وطلبات حذفها إلى فريقنا مباشرة عبر البريد الإلكتروني، ولا تعتمد على ردّ في المحادثة كتأكيد لتقديم الطلب أو تنفيذه.",
        ],
      },
    ],
  },
  sv: {
    back: "Tillbaka till startsidan",
    subtitle: "Planera din webbplats med BlueMind AI.",
    intro: "BlueMind AI hjälper dig att strukturera din webbplatsidé, förstå alternativen och förbereda din förfrågan steg för steg. Assistenten föreslår vad som kan passa ditt projekt, men det slutliga beslutet är ditt. Du kan alltid kontakta vårt team direkt via e-post om du föredrar det.",
    careLink: "Utforska BlueMind Care",
    emailLink: "Mejla vårt team",
    sections: [
      {
        id: "help", title: "Hur kan BlueMind AI hjälpa mig?",
        paragraphs: [
          "Börja med att beskriva din webbplatsidé och din verksamhet. Be BlueMind AI hjälpa dig att identifiera sidorna och funktionerna du behöver, utforska färger och innehållsupplägg samt jämföra paketen på vår webbplats. Fråga varför assistenten föreslår ett alternativ så att du kan göra ditt eget val. Bekräfta priser och tjänsternas innehåll med vårt team innan ni kommer överens om ett projekt.",
          "Du kan be assistenten sammanfatta de krav och tjänster ni har diskuterat och sedan granska och ändra sammanfattningen. Det går för närvarande inte att skicka en bekräftad förfrågan till vårt team direkt från chatten. Kontakta vårt team för att komma överens om omfattning, kostnad och nästa steg. Assistenten hjälper dig att planera; vårt team designar, bygger och levererar din webbplats.",
          "Betalning och utfärdande av fakturor via assistenten är inte tillgängliga för närvarande. Kontakta vårt team för att bekräfta vilka betalsätt som är tillgängliga för din förfrågan. En testbetalning är inte en betalning för ditt projekt.",
          "För hjälp efter lanseringen kan du utforska de tre BlueMind Care-abonnemangen: Essential, Plus och Pro. De aktuella beskrivningarna förklarar vilka uppdateringar, vilket underhåll och vilken support som ingår. Jämför dem med ditt projekts behov och de ändringar du räknar med, och bekräfta sedan tillgänglighet och villkor med vårt team. Det slutliga valet är ditt.",
        ],
      },
      {
        id: "information", title: "Hur hanterar BlueMind AI mina uppgifter?",
        paragraphs: [
          "BlueMind AI använder det du delar i samtalet för att förstå din idé och hjälpa dig att förbereda din förfrågan. Samtal kan sparas så att du kan återvända till dem. Dela bara den information som behövs för att planera din webbplats och undvik onödiga känsliga uppgifter.",
          "Chatthistorik och orderuppgifter är skilda saker. Ett meddelande i chatten bekräftar inte i sig en beställning. Att radera ett samtal innebär inte att uppgifterna i en beställning du har skickat också har raderats. Kontakta vårt team om du har frågor om dina uppgifter eller vill begära att de raderas. En begäran om radering är inte slutförd förrän vårt team bekräftar att den har genomförts.",
          "Skriv inte ditt kortnummer eller din säkerhetskod i chatten. När ett betalsätt är tillgängligt för din beställning ska du använda den särskilda betalningssidan. Skicka tills vidare frågor om dina uppgifter och begäran om radering direkt till vårt team via e-post. Betrakta inte ett svar i chatten som en bekräftelse på att en begäran har skickats eller genomförts.",
        ],
      },
    ],
  },
};
