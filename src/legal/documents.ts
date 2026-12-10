import type { Language } from "@/i18n/messages";

// Keep these in step with what the code actually does. Change `updated` and
// tell existing users in the app when a change is material.
export const legalContact = "thomasstudio.bkk@gmail.com";
export const minimumAge = 13;

export type LegalSection = { heading: string; body: string[] };
export type LegalDocument = {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};
export type LegalKind = "privacy" | "terms";

const mail = legalContact;

export const legalDocuments: Record<
  LegalKind,
  Record<Language, LegalDocument>
> = {
  privacy: {
    en: {
      title: "Privacy Policy",
      updated: "Last updated 10 December 2026",
      intro:
        "SarHmat is a food diary. This policy explains what we collect, why, who processes it, and the choices you have. “We” means the operator of SarHmat.",
      sections: [
        {
          heading: "What we collect",
          body: [
            "Account: your email address. Firebase Authentication handles your password; we never see it. If you sign in with Google, Google shares your email address, name and profile picture, and Firebase Authentication stores them with your account. We do not receive your Google password or access to other Google data.",
            "Diary: the foods, recipes, saved meals, diary entries, goals, language, time zone and menu preferences, and weekly menus that you enter.",
            "AI settings: your Gemini API key if you add one, stored encrypted, with its last four characters shown to you; whether you connected with an access PIN; and a daily count of AI requests made with the access PIN.",
            "Chat connections: if you connect ChatGPT or Claude, the client name, permissions you approved, expiry time and hashed access tokens.",
            "Crash reports: if the app fails while you are signed in, the error message, technical stack trace, the screen you were on and your account ID.",
            "Service logs: Google Cloud records technical request data, such as IP address and time, to run and protect the service.",
          ],
        },
        {
          heading: "On your device",
          body: [
            "The app keeps a copy of your diary on each device where you sign in, so it works offline, plus unsent changes until they sync. Signing out clears that copy. Your language choice is kept in browser storage. During ChatGPT or Claude sign-in, one cookie links your browser to that request for up to 10 minutes. We do not use advertising or analytics cookies.",
          ],
        },
        {
          heading: "How we use it",
          body: [
            "To provide the diary, sync it between your devices, calculate nutrition, answer AI requests you make, run the chat connectors you approve, and find and fix errors. We do not sell your data, show ads, or use your diary to profile you.",
          ],
        },
        {
          heading: "Who processes it",
          body: [
            "Google Firebase and Google Cloud store your account and diary and run our server functions in Singapore.",
            "Google Gemini receives only the food name or recipe text you submit, and the selected language, when you ask for an AI estimate. With your own Gemini key, Google’s terms for that key apply.",
            "USDA FoodData Central receives the search text when you search its food database.",
            "OpenAI (ChatGPT) or Anthropic (Claude) receive your weekly menus and the names and portions of saved meals and recipes, only if you connect that client, and only within the permissions you approve.",
          ],
        },
        {
          heading: "Health information",
          body: [
            "What you eat and your nutrition goals can be sensitive. We use them only to provide the service to you. SarHmat gives nutrition estimates, not medical advice.",
          ],
        },
        {
          heading: "How long we keep it",
          body: [
            "We keep your data until you delete it. When you delete an entry, saved meal or menu, it is removed straight away. When you remove a food from Foods, we keep it hidden instead, so the recipes and saved meals that use it keep their nutrition; you can restore it from Foods, and the JSON export marks it as archived. To erase a removed food, delete your account or email us. Deleting your account erases your diary, menus, settings, saved Gemini key and chat connections. A deletion marker without your data is kept for 31 days to block late writes. Crash reports and service logs follow Google Cloud’s log retention, normally 30 days.",
          ],
        },
        {
          heading: "Your choices",
          body: [
            "In Settings you can export all your data as JSON or CSV, delete your account, remove your Gemini key, disconnect the access PIN, and disconnect ChatGPT or Claude. You can also email us to ask about, correct or delete your data.",
          ],
        },
        {
          heading: "Security",
          body: [
            "Data is encrypted in transit. Access rules allow only your account to read your diary. Saved Gemini keys are encrypted and cannot be shown again, even to you. No system is perfectly secure, so keep your password private.",
          ],
        },
        {
          heading: "Children",
          body: [
            `SarHmat is not for children under ${minimumAge}. If you believe a child under ${minimumAge} has an account, contact us and we will delete it.`,
          ],
        },
        {
          heading: "Changes and contact",
          body: [
            `We will update the date above when this policy changes and tell you in the app about important changes. Questions or requests: ${mail}`,
          ],
        },
      ],
    },
    my: {
      title: "ကိုယ်ရေးအချက်အလက် မူဝါဒ",
      updated: "နောက်ဆုံးပြင်ဆင်သည့်ရက် ၂၀၂၆ ဒီဇင်ဘာ ၁၀",
      intro:
        "စားမှတ် (SarHmat) သည် အစားအသောက် မှတ်တမ်းအက်ပ် ဖြစ်ပါသည်။ ကျွန်ုပ်တို့ ဘာတွေ စုဆောင်းသလဲ၊ ဘာကြောင့်လဲ၊ ဘယ်သူတွေ လုပ်ဆောင်သလဲ၊ သင် ဘာတွေ ရွေးချယ်နိုင်သလဲ ဆိုတာကို ဒီမူဝါဒမှာ ရှင်းပြထားပါတယ်။ အင်္ဂလိပ်ဘာသာ မူကို အတည်ယူပါသည်။",
      sections: [
        {
          heading: "စုဆောင်းသော အချက်အလက်",
          body: [
            "အကောင့် - သင့်အီးမေးလ်လိပ်စာ။ စကားဝှက်ကို Firebase Authentication က ကိုင်တွယ်ပြီး ကျွန်ုပ်တို့ မမြင်ရပါ။ Google ဖြင့် ဝင်ပါက Google က သင့်အီးမေးလ်၊ အမည်နှင့် ပရိုဖိုင်ပုံကို မျှဝေပြီး Firebase Authentication က သင့်အကောင့်နှင့်အတူ သိမ်းပါသည်။ သင့် Google စကားဝှက် သို့မဟုတ် အခြား Google အချက်အလက်များကို ကျွန်ုပ်တို့ မရရှိပါ။",
            "မှတ်တမ်း - သင်ထည့်သော အစားအစာ၊ ချက်နည်း၊ သိမ်းထားသော အစားအစာစုံ၊ နေ့စဉ်မှတ်တမ်း၊ ပန်းတိုင်၊ ဘာသာစကား၊ အချိန်ဇုန်နှင့် စားစဉ် ရွေးချယ်မှု၊ အပတ်စဉ် စားစဉ်။",
            "AI ဆက်တင် - သင်ထည့်ပါက Gemini API key (စာဝှက်ထားပြီး နောက်ဆုံး စာလုံး ၄ လုံးသာ ပြသည်)၊ ဝင်ခွင့် PIN ဖြင့် ချိတ်ထားခြင်း ရှိ/မရှိ၊ PIN ဖြင့် တစ်နေ့ AI သုံးသည့် အကြိမ်ရေ။",
            "Chat ချိတ်ဆက်မှု - ChatGPT သို့မဟုတ် Claude ကို ချိတ်ပါက client အမည်၊ သင်ခွင့်ပြုသော ခွင့်ပြုချက်များ၊ သက်တမ်းကုန်ချိန်နှင့် hash လုပ်ထားသော token များ။",
            "ပျက်ယွင်းမှု အစီရင်ခံစာ - အကောင့်ဝင်ထားစဉ် အက်ပ် ပျက်ပါက error စာ၊ နည်းပညာဆိုင်ရာ stack trace၊ ဖွင့်ထားသော စာမျက်နှာနှင့် အကောင့် ID။",
            "ဝန်ဆောင်မှု log - ဝန်ဆောင်မှုကို လည်ပတ်ရန်နှင့် ကာကွယ်ရန် Google Cloud က IP လိပ်စာ၊ အချိန်ကဲ့သို့ နည်းပညာဆိုင်ရာ အချက်များကို မှတ်တမ်းတင်ပါသည်။",
          ],
        },
        {
          heading: "သင့်စက်ပေါ်တွင်",
          body: [
            "အင်တာနက်မရှိဘဲ သုံးနိုင်ရန် အကောင့်ဝင်ထားသော စက်တိုင်းတွင် မှတ်တမ်းမိတ္တူနှင့် မပို့ရသေးသော ပြင်ဆင်ချက်များကို သိမ်းပါသည်။ အကောင့်ထွက်ပါက ထိုမိတ္တူကို ဖျက်ပါသည်။ ဘာသာစကား ရွေးချယ်မှုကို browser storage တွင် သိမ်းပါသည်။ ChatGPT သို့မဟုတ် Claude ချိတ်ဆက်စဉ် cookie တစ်ခုကို ၁၀ မိနစ်အထိ သုံးပါသည်။ ကြော်ငြာ သို့မဟုတ် analytics cookie မသုံးပါ။",
          ],
        },
        {
          heading: "အသုံးပြုပုံ",
          body: [
            "မှတ်တမ်းဝန်ဆောင်မှု ပေးရန်၊ သင့်စက်များအကြား sync လုပ်ရန်၊ အာဟာရ တွက်ရန်၊ သင်တောင်းသော AI ခန့်မှန်းချက် ပေးရန်၊ သင်ခွင့်ပြုသော chat ချိတ်ဆက်မှု လည်ပတ်ရန်နှင့် အမှားများ ပြင်ရန်သာ သုံးပါသည်။ သင့်အချက်အလက်ကို မရောင်းပါ၊ ကြော်ငြာ မပြပါ။",
          ],
        },
        {
          heading: "လုပ်ဆောင်သူများ",
          body: [
            "Google Firebase နှင့် Google Cloud က သင့်အကောင့်နှင့် မှတ်တမ်းကို သိမ်းပြီး server function များကို စင်ကာပူတွင် လည်ပတ်ပါသည်။",
            "AI ခန့်မှန်းချက် တောင်းသည့်အခါ သင်ပို့သော အစားအစာအမည် သို့မဟုတ် ချက်နည်းစာနှင့် ဘာသာစကားကိုသာ Google Gemini သို့ ပို့ပါသည်။ ကိုယ်ပိုင် key သုံးပါက ထို key အတွက် Google ၏ စည်းမျဉ်းများ သက်ရောက်ပါသည်။",
            "USDA FoodData Central ကို ရှာဖွေသည့်အခါ ရှာသောစာကို USDA သို့ ပို့ပါသည်။",
            "ChatGPT (OpenAI) သို့မဟုတ် Claude (Anthropic) ကို ချိတ်ဆက်မှသာ သင်ခွင့်ပြုသလောက် အပတ်စဉ် စားစဉ်နှင့် သိမ်းထားသော အစားအစာ/ချက်နည်း အမည်နှင့် ပမာဏကို ရရှိပါသည်။",
          ],
        },
        {
          heading: "ကျန်းမာရေးဆိုင်ရာ အချက်အလက်",
          body: [
            "သင်စားသောအရာနှင့် အာဟာရပန်းတိုင်သည် ကိုယ်ရေးဆန်နိုင်ပါသည်။ ဝန်ဆောင်မှုပေးရန်သာ သုံးပါသည်။ စားမှတ်သည် ခန့်မှန်းချက်သာ ပေးပြီး ဆေးပညာဆိုင်ရာ အကြံဉာဏ် မဟုတ်ပါ။",
          ],
        },
        {
          heading: "သိမ်းဆည်းထားသည့်ကာလ",
          body: [
            "သင်မဖျက်မချင်း သိမ်းထားပါသည်။ မှတ်တမ်း၊ အတွဲ သို့မဟုတ် စားစဉ်ကို ဖျက်ပါက ချက်ချင်း ဖယ်ရှားပါသည်။ အစားအစာစာရင်းက ဖယ်လိုက်သော အစားအစာကိုမူ ၎င်းကို သုံးထားသော ချက်နည်းနှင့် အတွဲများ၏ အာဟာရ မပျောက်စေရန် ဝှက်ပြီး ဆက်သိမ်းထားပါသည်။ အစားအစာစာရင်းမှ ပြန်ထည့်နိုင်ပြီး JSON ထုတ်ယူမှုတွင် archived ဟု မှတ်သားထားပါသည်။ အပြီးဖျက်လိုပါက အကောင့်ဖျက်ပါ သို့မဟုတ် အီးမေးလ် ပို့ပါ။ အကောင့်ဖျက်ပါက မှတ်တမ်း၊ စားစဉ်၊ ဆက်တင်၊ Gemini key နှင့် chat ချိတ်ဆက်မှုများ အားလုံး ပျက်ပါသည်။ နောက်ကျရောက်သော ပြင်ဆင်ချက်များကို တားရန် သင့်ဒေတာမပါသော မှတ်သားချက်ကို ရက် ၃၁ ရက် ထားပါသည်။ Log များသည် ပုံမှန်အားဖြင့် ရက် ၃၀ ကြာပါသည်။",
          ],
        },
        {
          heading: "သင်၏ ရွေးချယ်ခွင့်",
          body: [
            "ဆက်တင်တွင် ဒေတာအားလုံးကို JSON သို့မဟုတ် CSV ဖြင့် ထုတ်ယူခြင်း၊ အကောင့်ဖျက်ခြင်း၊ Gemini key ဖယ်ခြင်း၊ PIN ချိတ်ဆက်မှု ဖြုတ်ခြင်းနှင့် ChatGPT/Claude ချိတ်ဆက်မှု ဖြုတ်ခြင်းတို့ လုပ်နိုင်ပါသည်။ သင့်ဒေတာအကြောင်း မေးမြန်းရန်၊ ပြင်ရန် သို့မဟုတ် ဖျက်ရန် အီးမေးလ်ပို့နိုင်ပါသည်။",
          ],
        },
        {
          heading: "လုံခြုံရေး",
          body: [
            "ဒေတာကို ပို့ဆောင်စဉ် စာဝှက်ထားပါသည်။ သင့်အကောင့်သာ သင့်မှတ်တမ်းကို ဖတ်နိုင်ပါသည်။ သိမ်းထားသော Gemini key ကို စာဝှက်ထားပြီး သင့်ကိုပင် ပြန်မပြပါ။ မည်သည့်စနစ်မျှ အပြည့်အဝ မလုံခြုံသဖြင့် စကားဝှက်ကို လျှို့ဝှက်ထားပါ။",
          ],
        },
        {
          heading: "ကလေးများ",
          body: [
            `အသက် ${minimumAge} နှစ်အောက် ကလေးများအတွက် မဟုတ်ပါ။ ထိုသို့သော အကောင့်ရှိကြောင်း သိပါက ဆက်သွယ်ပါ၊ ဖျက်ပေးပါမည်။`,
          ],
        },
        {
          heading: "ပြောင်းလဲမှုနှင့် ဆက်သွယ်ရန်",
          body: [
            `မူဝါဒ ပြောင်းလဲပါက အထက်ပါ ရက်စွဲကို ပြင်ပြီး အရေးကြီးသော ပြောင်းလဲမှုများကို အက်ပ်ထဲတွင် အသိပေးပါမည်။ မေးမြန်းရန် - ${mail}`,
          ],
        },
      ],
    },
  },
  terms: {
    en: {
      title: "Terms of Use",
      updated: "Last updated 3 December 2026",
      intro:
        "By creating an account or using SarHmat you agree to these terms. If you do not agree, do not use the app.",
      sections: [
        {
          heading: "Who can use SarHmat",
          body: [
            `You must be at least ${minimumAge}. If you are under the age of adulthood where you live, a parent or guardian must agree to these terms.`,
          ],
        },
        {
          heading: "Not medical advice",
          body: [
            "Nutrition values, calculations, goals and AI estimates are approximations for personal tracking. They are not medical, dietary or health advice. Talk to a qualified professional before changing your diet for a medical reason.",
          ],
        },
        {
          heading: "AI estimates",
          body: [
            "AI estimates can be wrong. Review and correct every value before you save it. You are responsible for what you save.",
          ],
        },
        {
          heading: "Your account and content",
          body: [
            "Keep your password private; you are responsible for activity on your account. You own what you enter. You allow us to store and process it only to provide the service to you.",
          ],
        },
        {
          heading: "Your Gemini key",
          body: [
            "If you add your own Gemini API key, AI requests you make use it, and Google’s terms, limits and any charges for that key apply to you. We use it only for your requests. You can remove it at any time.",
          ],
        },
        {
          heading: "Access PIN",
          body: [
            "An access PIN lets you use SarHmat’s AI within a daily limit. It is for you only; do not share or publish it. We may change limits, change the PIN or end PIN access at any time.",
          ],
        },
        {
          heading: "Acceptable use",
          body: [
            "Do not misuse the service: no attempts to access other accounts, overload or probe the service, guess PINs, bypass limits, or use automated tools other than the ChatGPT and Claude connectors we support.",
          ],
        },
        {
          heading: "Other services",
          body: [
            "Google, OpenAI and Anthropic services that you choose to use are governed by their own terms.",
          ],
        },
        {
          heading: "Availability and liability",
          body: [
            "SarHmat is provided “as is”, without warranties. We may change, pause or end features. To the extent the law allows, we are not liable for indirect losses or for decisions made using estimates from the app. Export your data if you need a copy.",
          ],
        },
        {
          heading: "Ending use",
          body: [
            "You can delete your account at any time in Settings. We may suspend accounts that break these terms or put the service or other people at risk.",
          ],
        },
        {
          heading: "Changes and contact",
          body: [
            `We will update the date above when these terms change and tell you in the app about important changes. Continuing to use SarHmat after a change means you accept it. Questions: ${mail}`,
          ],
        },
      ],
    },
    my: {
      title: "အသုံးပြုမှု စည်းမျဉ်းများ",
      updated: "နောက်ဆုံးပြင်ဆင်သည့်ရက် ၂၀၂၆ ဒီဇင်ဘာ ၃",
      intro:
        "အကောင့်ဖွင့်ခြင်း သို့မဟုတ် စားမှတ်ကို အသုံးပြုခြင်းဖြင့် ဤစည်းမျဉ်းများကို သဘောတူပါသည်။ သဘောမတူပါက မသုံးပါနှင့်။ အင်္ဂလိပ်ဘာသာ မူကို အတည်ယူပါသည်။",
      sections: [
        {
          heading: "အသုံးပြုနိုင်သူ",
          body: [
            `အသက် ${minimumAge} နှစ် အနည်းဆုံး ပြည့်ရပါမည်။ သင်နေထိုင်ရာ ဥပဒေအရ အရွယ်မရောက်သေးပါက မိဘ သို့မဟုတ် အုပ်ထိန်းသူ သဘောတူရပါမည်။`,
          ],
        },
        {
          heading: "ဆေးပညာဆိုင်ရာ အကြံဉာဏ် မဟုတ်ပါ",
          body: [
            "အာဟာရတန်ဖိုး၊ တွက်ချက်မှု၊ ပန်းတိုင်နှင့် AI ခန့်မှန်းချက်များသည် ကိုယ်တိုင်မှတ်တမ်းတင်ရန် ခန့်မှန်းချက်သာ ဖြစ်ပါသည်။ ကျန်းမာရေးအကြောင်းကြောင့် အစားအသောက် ပြောင်းမည်ဆိုပါက ကျွမ်းကျင်သူနှင့် တိုင်ပင်ပါ။",
          ],
        },
        {
          heading: "AI ခန့်မှန်းချက်",
          body: [
            "AI ခန့်မှန်းချက် မှားနိုင်ပါသည်။ မသိမ်းမီ တန်ဖိုးတိုင်းကို စစ်ပြီး ပြင်ပါ။ သင်သိမ်းသော အရာအတွက် သင်တာဝန်ယူရပါမည်။",
          ],
        },
        {
          heading: "သင့်အကောင့်နှင့် အကြောင်းအရာ",
          body: [
            "စကားဝှက်ကို လျှို့ဝှက်ထားပါ။ သင့်အကောင့်ပေါ်ရှိ လုပ်ဆောင်ချက်များအတွက် သင်တာဝန်ရှိပါသည်။ သင်ထည့်သော အကြောင်းအရာသည် သင်ပိုင်ပါသည်။ ဝန်ဆောင်မှုပေးရန်အတွက်သာ သိမ်းဆည်း လုပ်ဆောင်ခွင့် ပေးပါသည်။",
          ],
        },
        {
          heading: "သင့် Gemini key",
          body: [
            "ကိုယ်ပိုင် Gemini API key ထည့်ပါက သင်တောင်းသော AI လုပ်ဆောင်ချက်များတွင် သုံးပြီး ထို key အတွက် Google ၏ စည်းမျဉ်း၊ ကန့်သတ်ချက်နှင့် ကုန်ကျစရိတ်များ သင့်အပေါ် သက်ရောက်ပါသည်။ အချိန်မရွေး ဖယ်ရှားနိုင်ပါသည်။",
          ],
        },
        {
          heading: "ဝင်ခွင့် PIN",
          body: [
            "ဝင်ခွင့် PIN ဖြင့် စားမှတ် AI ကို တစ်နေ့ကန့်သတ်ချက်အတွင်း သုံးနိုင်ပါသည်။ သင်တစ်ဦးတည်းအတွက်သာ ဖြစ်ပြီး မမျှဝေပါနှင့်။ ကန့်သတ်ချက်၊ PIN သို့မဟုတ် PIN ဝင်ခွင့်ကို အချိန်မရွေး ပြောင်းလဲ သို့မဟုတ် ရပ်ဆိုင်းနိုင်ပါသည်။",
          ],
        },
        {
          heading: "လက်ခံနိုင်သော အသုံးပြုမှု",
          body: [
            "အခြားအကောင့်များကို ဝင်ရန်ကြိုးစားခြင်း၊ ဝန်ဆောင်မှုကို ဝန်ပိစေခြင်း၊ PIN ခန့်မှန်းခြင်း၊ ကန့်သတ်ချက် ကျော်ခြင်းနှင့် ကျွန်ုပ်တို့ ပံ့ပိုးသော ChatGPT/Claude ချိတ်ဆက်မှုမှလွဲ၍ အလိုအလျောက် tool များ သုံးခြင်း မပြုရပါ။",
          ],
        },
        {
          heading: "အခြား ဝန်ဆောင်မှုများ",
          body: [
            "သင်ရွေးသုံးသော Google၊ OpenAI နှင့် Anthropic ဝန်ဆောင်မှုများသည် ၎င်းတို့၏ ကိုယ်ပိုင်စည်းမျဉ်းများအတိုင်း ဖြစ်ပါသည်။",
          ],
        },
        {
          heading: "ရရှိနိုင်မှုနှင့် တာဝန်ယူမှု",
          body: [
            "စားမှတ်ကို “ရှိသည့်အတိုင်း” ပေးပြီး အာမခံချက် မရှိပါ။ လုပ်ဆောင်ချက်များကို ပြောင်း၊ ရပ် သို့မဟုတ် ဖြုတ်နိုင်ပါသည်။ ဥပဒေခွင့်ပြုသလောက် သွယ်ဝိုက်ဆုံးရှုံးမှုနှင့် ခန့်မှန်းချက်များအပေါ် အခြေခံ၍ ချသော ဆုံးဖြတ်ချက်များအတွက် တာဝန်မယူပါ။ မိတ္တူလိုပါက ဒေတာ ထုတ်ယူထားပါ။",
          ],
        },
        {
          heading: "အသုံးပြုမှု ရပ်ဆိုင်းခြင်း",
          body: [
            "ဆက်တင်တွင် အကောင့်ကို အချိန်မရွေး ဖျက်နိုင်ပါသည်။ စည်းမျဉ်းချိုးဖောက်သော သို့မဟုတ် ဝန်ဆောင်မှု၊ အခြားသူများကို အန္တရာယ်ဖြစ်စေသော အကောင့်များကို ရပ်ဆိုင်းနိုင်ပါသည်။",
          ],
        },
        {
          heading: "ပြောင်းလဲမှုနှင့် ဆက်သွယ်ရန်",
          body: [
            `စည်းမျဉ်းပြောင်းပါက အထက်ပါ ရက်စွဲကို ပြင်ပြီး အရေးကြီးသော ပြောင်းလဲမှုများကို အက်ပ်ထဲတွင် အသိပေးပါမည်။ ပြောင်းလဲပြီးနောက် ဆက်သုံးခြင်းသည် လက်ခံခြင်း ဖြစ်ပါသည်။ မေးမြန်းရန် - ${mail}`,
          ],
        },
      ],
    },
  },
};
