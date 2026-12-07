import type { Language } from "@/i18n/messages";

// The user guide at /guide. Keep it in step with the app: button names are
// quoted from src/i18n/messages.ts and src/i18n/labels.ts, and both languages
// must keep the same sections and block shapes (tests/guide.test.ts checks).
//
// Inline markup: **bold** for on-screen names, [text](href) for links, and
// {origin} for this site's address (filled in when the page renders).

export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "h3"; text: string }
  | { type: "steps"; items: string[] }
  | { type: "list"; items: string[] }
  | { type: "tip"; text: string }
  | { type: "note"; text: string };

export type GuideSection = {
  id: string;
  heading: string;
  blocks: GuideBlock[];
};

export type GuideDocument = {
  title: string;
  updated: string;
  intro: string;
  contents: string;
  backToTop: string;
  sections: GuideSection[];
};

const p = (text: string): GuideBlock => ({ type: "p", text });
const h3 = (text: string): GuideBlock => ({ type: "h3", text });
const steps = (...items: string[]): GuideBlock => ({ type: "steps", items });
const list = (...items: string[]): GuideBlock => ({ type: "list", items });
const tip = (text: string): GuideBlock => ({ type: "tip", text });
const note = (text: string): GuideBlock => ({ type: "note", text });

const en: GuideDocument = {
  title: "SarHmat user guide",
  updated: "Last updated 6 December 2026",
  intro:
    "SarHmat is a food diary for your phone and computer. Log what you eat, see your calories and protein for the day, plan the week’s meals, and keep your own foods, recipes and saved meals. This guide walks through every screen, from creating an account to exporting your data.",
  contents: "Contents",
  backToTop: "Back to top",
  sections: [
    {
      id: "getting-started",
      heading: "1. Getting started",
      blocks: [
        h3("Create an account"),
        steps(
          "Open SarHmat and choose **Create a new account**.",
          "Enter your email address and a password of at least 6 characters. Tap **Show characters** to check what you typed. Or skip the password and tap **Continue with Google**.",
          "Tap **Create account**. You must be 13 or older and agree to the [Terms of Use](/terms) and [Privacy Policy](/privacy).",
        ),
        h3("Sign in on another device"),
        p(
          "Choose **I already have an account**, enter the same email and password and tap **Sign in**. If you created the account with Google, tap **Continue with Google** instead. Your diary syncs to every device where you are signed in.",
        ),
        h3("Forgot your password"),
        p(
          "On the sign-in screen, enter your email and tap **Reset password**. If that email has an account, a reset link arrives in your inbox. Check your spam folder if you don’t see it. Accounts made with Google have no SarHmat password; use **Continue with Google**.",
        ),
        h3("Choose a language"),
        p(
          "SarHmat works in Burmese (မြန်မာ) and English. Switch on the sign-in screen, at the top of this guide, or in **Settings → Preferences → Language**. Your choice is saved to your account and follows you to other devices.",
        ),
        h3("Find your way around"),
        p(
          "Five tabs sit at the bottom of the screen on a phone and down the side on a wider screen:",
        ),
        list(
          "**Today**: what you ate today, with your protein, calories and other nutrients.",
          "**Foods**: your ingredients, recipes and saved meals.",
          "**History**: any earlier day, with your 7-day and 30-day trends.",
          "**Menu**: a weekly meal plan.",
          "**Settings**: goals, preferences, AI, connected apps, starter foods and your account.",
        ),
      ],
    },
    {
      id: "starter-foods",
      heading: "2. Start with the starter foods",
      blocks: [
        p(
          "A new account starts with a ready-made set of everyday ingredients (rice, eggs, chicken, fish, tofu, oil, vegetables, fruit and more, with values from USDA FoodData Central), a few home recipes such as mohinga, and a few saved meals, so you can log right away.",
        ),
        steps(
          "To bring back starter foods you removed, tap **Set up starter foods** in **Settings → Starter foods**.",
          "Check how many foods and saved meals will be added, then tap **Add them**.",
        ),
        p(
          "A message tells you how many were added. The starter foods are now your own: edit or remove any of them. Running it again only adds the ones you don’t have, so nothing is duplicated and your edits are kept.",
        ),
      ],
    },
    {
      id: "goals",
      heading: "3. Set your daily goals",
      blocks: [
        steps(
          "The first time you open **Today**, the **Set your daily goal** card asks for them. Later, open **Settings → Daily goals**.",
          "Enter **Daily protein (g)** and, if you want, **Daily calories (kcal)**. Leave a box blank for no goal.",
          "Tap **Save goals**.",
        ),
        tip(
          "There is one current goal. **Today**, **History** and the weekly **Menu** compare every day with it.",
        ),
      ],
    },
    {
      id: "diary",
      heading: "4. Today and History",
      blocks: [
        p(
          "**Today** opens first. The ring shows your protein against your goal (the inner ring is calories, when you set a calorie goal), with **Calories logged** and your carbs, fat and fiber below it. Next to it are four meals, **Breakfast**, **Lunch**, **Dinner** and **Snack**, each listing what you logged with its calories and protein.",
        ),
        list(
          "An empty meal offers **Repeat yesterday** (or an earlier day) to log the same food again in one tap.",
          "**History** shows **Nutrition trends** for 7 or 30 days: average protein and calories, your protein goal streak and a daily chart. Tap a bar to open that day.",
          "On **History**, use the ‹ › arrows or the date field to open any past day. Add, edit and delete entries there just as on **Today**.",
        ),
        note(
          "If you see **Totals exclude unknown nutrient values.**, at least one food has a blank value. Blank means unknown, which is different from zero. Edit the food to fill it in.",
        ),
      ],
    },
    {
      id: "log-food",
      heading: "5. Log what you eat",
      blocks: [
        steps(
          "Tap **+** beside the meal, for example Lunch.",
          "Pick a food. **Recently logged** comes first, then **Saved meals**, **Recipes** and **Ingredients**. Type in **Search foods** to find one, for example “rice” or “peanut butter”. If it isn’t there, choose **Add a new food**.",
          "Enter the **Amount** and choose a **Unit**. The units come from the food, such as grams, pieces or cups. Amounts can be decimals or fractions, in English or Burmese digits: 0.5, ½, ၁၀၀ and 1 1/2 all work.",
          "Check the calories and protein preview, then tap **Save entry**.",
        ),
        p(
          "For a food you eat often that’s three taps: **+**, the food, **Save entry**. A message confirms it, for example “Rice logged to Lunch”, with **Undo** for a few seconds.",
        ),
        h3("Log a saved meal"),
        p(
          "Pick a saved meal in the same list and tap **Log 3 items** (or however many it has). Every item is logged to that meal as its own entry. See [Saved meals](#saved-meals).",
        ),
        h3("Edit, delete and undo"),
        steps(
          "Tap an entry to open **Edit food entry**.",
          "Change the amount or unit, or tap **Choose another** for a different food, then tap **Save entry**.",
          "To remove it, tap **Delete**.",
        ),
        p(
          "Logging, editing and deleting all show **Undo** for a few seconds. Each entry keeps the values it was logged with, so correcting a food later never changes past days.",
        ),
      ],
    },
    {
      id: "foods",
      heading: "6. The Foods tab",
      blocks: [
        p(
          "**Foods** holds everything you can log, in three parts: **Ingredients**, **Recipes** and **Saved meals**. Search the list, or tap an item to edit it.",
        ),
        p(
          "Tap **New** to add an **Ingredient**, a **Recipe** or a **Saved meal**.",
        ),
        h3("Remove and restore a food"),
        p(
          "Open the food, tap **Remove from Foods**, then **Confirm removal**. Past diary entries keep showing it. A recipe or saved meal that uses it can’t log that item until you restore the food. Removed foods are listed under **Removed foods** at the bottom of the list; tap **Restore** to bring one back.",
        ),
      ],
    },
    {
      id: "new-food",
      heading: "7. Add an ingredient",
      blocks: [
        p(
          "Tap **New → Ingredient**, or **Add a new food** while logging. Fill in:",
        ),
        list(
          "**Name (Burmese)** and an optional **English name**.",
          "**Reference amount** and **Unit**: the amount the values describe, such as 100 g or 1 serving, exactly as printed on the label.",
          "**Calories (kcal)**, **Protein** and, if you know them, **Carbs**, **Fat** and **Fiber** for that amount. Leave a value blank if you don’t know it; enter 0 only when it really is zero.",
          "**Source** and **Source details**: where the values came from, such as a product label, with a note or link.",
        ),
        h3("Three ways to fill in the values"),
        list(
          "**From the label**: type the values printed on the packet.",
          "**Search USDA FoodData Central**: search by name and pick a match to copy its values. This needs internet.",
          "**Fill with AI**: type the name and tap **Fill with AI**. Gemini estimates the values. Review and edit them before saving. See [AI features](#ai).",
        ),
        h3("Household measurements"),
        p(
          "Grams and kilograms (or milliliters and liters) convert automatically. To log in cups, spoons, pieces, slices, bottles or servings, tap **Add a household unit** under **Household measurements**, choose the unit and enter the **Amount equivalent to 1** of it. For example, 1 cup of cooked rice = 158 g.",
        ),
      ],
    },
    {
      id: "recipes",
      heading: "8. Home recipes",
      blocks: [
        p(
          "A recipe works out nutrition for a dish you cook from its ingredients. After you save it, you can log it like any food.",
        ),
        steps(
          "Tap **New → Recipe** and enter its **Name (Burmese)** and, if you like, its **English name**.",
          "Under **Ingredients**, tap **Add ingredient** for each one and enter the grams you used. Include cooking oil and sauces. An ingredient you don’t have yet can be added on the spot.",
          "If you know them, enter the **Total cooked weight (g)** of the finished pot and the **Total number of servings**.",
          "Tap **Save**. The recipe appears in **Foods → Recipes**.",
        ),
        p(
          "With a cooked weight you log the grams on your plate; with servings you log a number of servings. With neither, the recipe is measured by the raw weight of its ingredients. When you edit an ingredient, the recipes that use it are worked out again.",
        ),
        h3("Fill a recipe from text with AI"),
        steps(
          "In the recipe form, tap **Fill from recipe text with AI**.",
          "In **Full recipe**, paste or type the recipe: every ingredient with its amount, including oil and sauces, how you cooked it, and the finished weight if you know it.",
          "Tap **Generate food item**. The ingredients are filled in, and any that aren’t in your Foods yet are added as new ingredients.",
          "Check everything, fix what looks wrong and tap **Save**.",
        ),
      ],
    },
    {
      id: "saved-meals",
      heading: "9. Saved meals",
      blocks: [
        p(
          "A saved meal is a set of foods you often eat together, such as your usual breakfast, logged in one step.",
        ),
        steps(
          "Tap **New → Saved meal**.",
          "Give it a **Name**, then tap **Add food** for each item and set its amount and unit (up to 30 items).",
          "Tap **Save**. It appears in **Foods → Saved meals**.",
        ),
        p(
          "To use it, tap **+** on a meal in **Today** and pick it. Each item becomes its own entry that you can edit or delete. Deleting a saved meal never removes entries already in your diary.",
        ),
      ],
    },
    {
      id: "menu",
      heading: "10. Weekly menu",
      blocks: [
        p(
          "**Menu** plans meals ahead, one week (Monday to Sunday) at a time. Use **Previous week**, **Next week** and **This week** to move around. On a phone a day strip shows one day at a time; on a wider screen the whole week appears in columns.",
        ),
        h3("Plan a meal"),
        steps(
          "Tap an empty slot (**Open**) or a planned one.",
          "Under **What to plan**, choose a food with an amount, a saved meal, or type a **Dish name**.",
          "If the meal already has items, choose **Add to this meal** or **Replace the whole meal**.",
          "Tap **Save**.",
        ),
        p(
          "A meal holds up to four items. In the slot you can also **Remove** one item, **Clear slot**, or **Swap with** another meal in the same week.",
        ),
        h3("Totals"),
        p(
          "Each day shows a **Planned day total** against your daily goals, and the week shows a **Planned week total**. Typed-in dish names have no nutrition values, so the totals say how many items are left out, for example “2 without nutrition”.",
        ),
        h3("From plan to diary"),
        p(
          "Tap **Log this meal** on a planned meal. The log sheet opens with the planned food and amount, or the saved meal, ready to check and save. For a typed dish name it searches your foods for that name.",
        ),
        h3("Options"),
        list(
          "**Settings → Menu settings → Hide breakfast slots** hides breakfast in the menu, and on **Today** and **History** when nothing is logged for it.",
          "**Settings → Menu settings → Planning time zone** sets which day counts as today in the menu.",
          "Menu changes made offline are kept on this device and sync when you reconnect.",
        ),
      ],
    },
    {
      id: "ai",
      heading: "11. AI features",
      blocks: [
        p(
          "AI can estimate an ingredient’s values from its name (**Fill with AI**) or a recipe from its text (**Fill from recipe text with AI**). It uses Google Gemini. AI is optional: you can always enter values yourself.",
        ),
        h3("Turn AI on"),
        p("Open **Settings → AI features** and choose one option:"),
        list(
          "**Your own Gemini API key**: tap **Get a free key from Google AI Studio**, copy the key, paste it into **Gemini API key**, and tap **Save key**. The key is encrypted and can’t be viewed again; SarHmat shows only its last four characters. Use **Replace key** or **Remove Gemini key** to change it.",
          "**Access PIN (6 digits)**: if the person who runs SarHmat gave you a PIN, enter it and tap **Connect**. A PIN allows up to 100 AI requests a day. The count resets at 00:00 UTC (6:30 a.m. Myanmar time). After 5 wrong tries, PIN entry is locked for 15 minutes.",
        ),
        p(
          "When you have both, your own key is used first. The status at the top tells you which one is active, or that AI is off.",
        ),
        h3("What is sent"),
        p(
          "Only the food name or recipe text you submit, plus your language, goes to Gemini. Your diary, goals and email are never sent.",
        ),
        note(
          "AI values are estimates. Always review and correct them before saving, especially oil, portion sizes and cooked versus raw weights.",
        ),
        h3("Common messages"),
        list(
          "**To use AI, add a Gemini key or access PIN in Settings.** AI isn’t set up yet; tap **Open AI settings**.",
          "**Today's AI limit is used up.** The PIN’s daily limit is reached; try tomorrow or add your own key.",
          "**Gemini rejected this key.** The key was mistyped or disabled; paste it again.",
          "**Your Gemini key is out of quota.** Your own key reached Google’s limit; try later.",
          "**Try a more specific food name.** Add detail, for example “fried rice with egg” instead of “rice”.",
        ),
      ],
    },
    {
      id: "chat",
      heading: "12. Use your menu from ChatGPT or Claude",
      blocks: [
        p(
          "You can connect your weekly menu to ChatGPT or Claude and ask the chat to read or plan your week, for example “Plan next week’s dinners using my saved recipes”.",
        ),
        steps(
          "In ChatGPT or Claude, open the connector settings and add a custom connector with this address: **{origin}/mcp**",
          "The chat opens a SarHmat sign-in page. Sign in with your SarHmat account.",
          "Check the account email and the permissions requested: **Read weekly menus**, **Read foods, recipes and saved meals** and, where available, **Change weekly menus**.",
          "Choose **Allow access**, or **Allow read access only** if the chat should only look.",
        ),
        p(
          "The chat sees only your weekly menus and the names and units of your foods, recipes and saved meals. It never sees your diary, goals or AI key.",
        ),
        p(
          "To disconnect, open **Settings → Connected apps** and tap **Disconnect ChatGPT** or **Disconnect Claude**. To grant more access later, connect again from the chat.",
        ),
        tip(
          "If the sign-in page says the connection request is unavailable, it expired. Start again from the chat.",
        ),
      ],
    },
    {
      id: "install",
      heading: "13. Install SarHmat on your device",
      blocks: [
        p(
          "SarHmat runs in the browser, but installing it puts an icon on your Home Screen or Dock and opens it full screen like an ordinary app. On the sign-in screen or in **Settings → Preferences**, tap **Install app** for steps tailored to your device.",
        ),
        h3("iPhone or iPad (Safari)"),
        steps(
          "Open SarHmat in Safari and tap **Share**. If it’s hidden, open the Page Menu first.",
          "Choose **Add to Home Screen**. If it’s hidden, look under **Edit Actions**.",
          "If you see **Open as Web App**, turn it on, then tap **Add**.",
        ),
        h3("Android (Chrome)"),
        steps(
          "Open SarHmat in Chrome and tap the three-dot menu.",
          "Choose **Install app** or **Add to Home screen**.",
          "Confirm, then open SarHmat from your Home Screen.",
        ),
        h3("Mac (Safari)"),
        steps(
          "Open SarHmat in Safari on macOS Sonoma or later.",
          "Choose **Add to Dock** from the **File** or **Share** menu.",
          "Click **Add**, then open SarHmat from the Dock or Applications.",
        ),
        h3("Windows, Mac or Linux (Chrome or Edge)"),
        steps(
          "Open SarHmat in Chrome or Edge.",
          "Click the install icon in the address bar, or find **Install** in the browser menu.",
          "Confirm, then open SarHmat from your app list.",
        ),
      ],
    },
    {
      id: "offline",
      heading: "14. Offline use and updates",
      blocks: [
        p(
          "SarHmat keeps a copy of your diary, foods and menu on your device. Without internet you can still open the app, log, edit and plan. A banner says **You're offline. Changes are kept on this device and sync when you reconnect.** Your changes upload by themselves when you’re back online. Signing out removes the copy from the device.",
        ),
        h3("When something isn’t saved"),
        p(
          "If a change can’t be saved, a banner says **Couldn't save your changes.** Tap **Try again**, or **Dismiss** and make the change again. If the diary can’t open, tap **Try opening again**.",
        ),
        h3("Updates"),
        p(
          "When a new version is ready, SarHmat shows **A new version of SarHmat is ready.** with **Update now**. If another window updated first, reload when asked.",
        ),
        note("Sign out only while online, so every change has uploaded first."),
      ],
    },
    {
      id: "account",
      heading: "15. Your data and account",
      blocks: [
        p("Everything is under **Settings → Account**."),
        list(
          "**Export JSON** or **Export CSV**: download a copy of all your data. JSON is complete; CSV opens in a spreadsheet.",
          "**Reset password**: sends a reset link to your email. Not shown for accounts that sign in with Google.",
          "**Sign out**: signs you out and clears this device’s copy of your diary.",
          "**Delete account**: permanently erases your account, diary, foods, plans, AI key and app connections. Export a copy first if you want one, then enter your password and tap **Permanently delete account**. With a Google account, tap **Confirm with Google and delete** and choose the same Google account.",
        ),
        p(
          "Your diary is private to your account. See the [Privacy Policy](/privacy) for what is stored, who processes it and for how long, and the [Terms of Use](/terms).",
        ),
      ],
    },
    {
      id: "faq",
      heading: "16. Troubleshooting",
      blocks: [
        h3("“This unit can't be converted”"),
        p(
          "The food has no conversion for that unit. Pick another unit, or add it under **Household measurements** in the food.",
        ),
        h3("My totals look too low"),
        p(
          "If you see **Totals exclude unknown nutrient values.**, a food has a blank calories or protein value. Fill it in from the label or with AI.",
        ),
        h3("The AI buttons don’t work"),
        p(
          "AI needs internet and either a Gemini key or an access PIN. See [AI features](#ai).",
        ),
        h3("My Foods list is empty"),
        p(
          "New accounts start empty. Tap **Set up starter foods**, or add your own. See [Start with the starter foods](#starter-foods).",
        ),
        h3("“Something went wrong”"),
        p(
          "Tap **Reload**. Your saved entries are safe. The error is reported automatically so it can be fixed.",
        ),
        h3("Still stuck?"),
        p(
          "Email the address in the [Privacy Policy](/privacy). Say what you were doing, what you expected and what you saw.",
        ),
        note(
          "SarHmat gives nutrition estimates, not medical advice. Talk to a doctor or dietitian about your health or diet.",
        ),
      ],
    },
  ],
};

const my: GuideDocument = {
  title: "စားမှတ် အသုံးပြုနည်း လမ်းညွှန်",
  updated: "နောက်ဆုံးပြင်ဆင်သည့်ရက် ၂၀၂၆ ဒီဇင်ဘာ ၆",
  intro:
    "စားမှတ်သည် ဖုန်းနှင့် ကွန်ပျူတာတွင် သုံးနိုင်သော အစားအသောက် မှတ်တမ်းအက်ပ် ဖြစ်ပါတယ်။ စားထားတာတွေ မှတ်ပြီး တစ်နေ့တာ ကယ်လိုရီနဲ့ ပရိုတင်းကို ကြည့်နိုင်တယ်၊ တစ်ပတ်စာ စားစဉ် စီစဉ်နိုင်တယ်၊ ကိုယ်ပိုင် အစားအစာ၊ ချက်နည်းနဲ့ သိမ်းထားတဲ့ အတွဲတွေကို ထားနိုင်ပါတယ်။ ဒီလမ်းညွှန်မှာ အကောင့်ဖွင့်တာကနေ ဒေတာထုတ်ယူတာအထိ စာမျက်နှာတိုင်းကို အဆင့်လိုက် ရှင်းပြထားပါတယ်။",
  contents: "မာတိကာ",
  backToTop: "အပေါ်သို့",
  sections: [
    {
      id: "getting-started",
      heading: "၁။ စတင်အသုံးပြုခြင်း",
      blocks: [
        h3("အကောင့်ဖွင့်ခြင်း"),
        steps(
          "စားမှတ်ကို ဖွင့်ပြီး **အကောင့် အသစ်ဖွင့်မယ်** ကို ရွေးပါ။",
          "အီးမေးလ်လိပ်စာနဲ့ အနည်းဆုံး ၆ လုံးပါတဲ့ စကားဝှက် ထည့်ပါ။ ရိုက်ထားတာ မှန်မမှန် စစ်ချင်ရင် **ရိုက်ထားတဲ့ စာလုံးတွေ ပြမယ်** ကို နှိပ်ပါ။ စကားဝှက် မသုံးချင်ရင် **Google နဲ့ ဆက်သွားမယ်** ကို နှိပ်ပါ။",
          "**အကောင့် ဖွင့်မယ်** ကို နှိပ်ပါ။ အသက် ၁၃ နှစ်နှင့်အထက် ဖြစ်ရပြီး [ဝန်ဆောင်မှု စည်းမျဉ်းများ](/terms) နှင့် [ကိုယ်ရေးအချက်အလက် မူဝါဒ](/privacy) ကို သဘောတူရပါမယ်။",
        ),
        h3("တခြားစက်မှာ အကောင့်ဝင်ခြင်း"),
        p(
          "**အကောင့် ရှိပြီးသားပါ** ကို ရွေးပြီး အီးမေးလ်နဲ့ စကားဝှက် အတူတူကို ထည့်ကာ **အကောင့် ဝင်မယ်** ကို နှိပ်ပါ။ Google နဲ့ အကောင့်ဖွင့်ထားရင် **Google နဲ့ ဆက်သွားမယ်** ကို နှိပ်ပါ။ အကောင့်ဝင်ထားတဲ့ စက်တိုင်းမှာ မှတ်တမ်းက အလိုအလျောက် ကိုက်ညီနေပါမယ်။",
        ),
        h3("စကားဝှက် မေ့သွားရင်"),
        p(
          "အကောင့်ဝင်တဲ့ စာမျက်နှာမှာ အီးမေးလ် ထည့်ပြီး **စကားဝှက် ပြန်သတ်မှတ်မယ်** ကို နှိပ်ပါ။ အဲဒီအီးမေးလ်နဲ့ အကောင့်ရှိရင် စကားဝှက် ပြန်သတ်မှတ်ဖို့ လင့်ခ် ရောက်လာပါမယ်။ မတွေ့ရင် Spam ဖိုင်တွဲကိုလည်း စစ်ကြည့်ပါ။ Google နဲ့ ဖွင့်ထားတဲ့ အကောင့်မှာ စကားဝှက် မရှိပါ။ **Google နဲ့ ဆက်သွားမယ်** ကို သုံးပါ။",
        ),
        h3("ဘာသာစကား ရွေးခြင်း"),
        p(
          "စားမှတ်ကို မြန်မာ နဲ့ English နှစ်မျိုးလုံးဖြင့် သုံးနိုင်ပါတယ်။ အကောင့်ဝင်တဲ့ စာမျက်နှာ၊ ဒီလမ်းညွှန်ရဲ့ အပေါ်ဆုံး သို့မဟုတ် **ဆက်တင် → အသုံးပြုပုံ → ဘာသာစကား** မှာ ပြောင်းနိုင်ပါတယ်။ ရွေးထားတဲ့ ဘာသာစကားကို အကောင့်မှာ သိမ်းထားလို့ တခြားစက်တွေမှာလည်း အတူတူ ဖြစ်နေပါမယ်။",
        ),
        h3("မီနူး တစ်ခုချင်း"),
        p("ဖုန်းမှာ မျက်နှာပြင်အောက်ခြေ၊ မျက်နှာပြင်ကျယ်ရင် ဘေးဘက်မှာ မီနူး ငါးခု ရှိပါတယ် -"),
        list(
          "**ယနေ့** - ဒီနေ့ စားထားတာနဲ့ ပရိုတင်း၊ ကယ်လိုရီ၊ တခြား အာဟာရများ။",
          "**အစားအစာ** - ကိုယ်ပိုင် ပါဝင်ပစ္စည်း၊ ချက်နည်းနဲ့ သိမ်းထားတဲ့ အတွဲများ။",
          "**မှတ်တမ်း** - အရင်ရက်တွေနဲ့ ၇ ရက်၊ ၃၀ ရက် အနှစ်ချုပ်။",
          "**စားစဉ်** - တစ်ပတ်စာ စားစဉ် စီစဉ်ချက်။",
          "**ဆက်တင်** - ပန်းတိုင်၊ အသုံးပြုပုံ၊ AI၊ ချိတ်ဆက်ထားသော အက်ပ်များ၊ အခြေခံ အစားအစာနဲ့ အကောင့်။",
        ),
      ],
    },
    {
      id: "starter-foods",
      heading: "၂။ အခြေခံ အစားအစာများနဲ့ စခြင်း",
      blocks: [
        p(
          "အကောင့်အသစ်မှာ နေ့စဉ်စားနေကျ ပါဝင်ပစ္စည်းများ (ထမင်း၊ ကြက်ဥ၊ ကြက်သား၊ ငါး၊ တို့ဟူး၊ ဆီ၊ ဟင်းသီးဟင်းရွက်၊ သစ်သီး စသည်၊ USDA FoodData Central တန်ဖိုးများဖြင့်)၊ မုန့်ဟင်းခါး လိုမျိုး အိမ်ချက်နည်း အချို့နဲ့ သိမ်းထားတဲ့ အတွဲ အချို့ ကြိုတင်ပါလာလို့ ချက်ချင်း စမှတ်နိုင်ပါတယ်။",
        ),
        steps(
          "ဖယ်ထားတဲ့ အခြေခံ အစားအစာတွေ ပြန်လိုချင်ရင် **ဆက်တင် → အခြေခံ အစားအစာများ** မှာ **အခြေခံ အစားအစာများ ထည့်မယ်** ကို နှိပ်ပါ။",
          "အစားအစာနဲ့ အတွဲ ဘယ်နှခု ထည့်မလဲ စစ်ပြီး **ထည့်မယ်** ကို နှိပ်ပါ။",
        ),
        p(
          "ဘယ်နှခု ထည့်ပြီးလဲ ပြောပြပါမယ်။ ထည့်ပြီးတာတွေက သင့်ကိုယ်ပိုင် ဖြစ်သွားလို့ ကြိုက်သလို ပြင်၊ ဖယ်နိုင်ပါတယ်။ ထပ်နှိပ်ရင် မရှိသေးတာတွေကိုပဲ ထည့်လို့ နှစ်ခါ မပါသလို ပြင်ထားတာတွေလည်း မပျောက်ပါ။",
        ),
      ],
    },
    {
      id: "goals",
      heading: "၃။ နေ့စဉ် ပန်းတိုင် သတ်မှတ်ခြင်း",
      blocks: [
        steps(
          "**ယနေ့** ကို ပထမဆုံး ဖွင့်တဲ့အခါ **သင့်နေ့စဉ် ပန်းတိုင် သတ်မှတ်ပါ** ကတ်က မေးပါလိမ့်မယ်။ နောက်ပိုင်း **ဆက်တင် → နေ့စဉ် ပန်းတိုင်** မှာ ပြင်နိုင်ပါတယ်။",
          "**တစ်နေ့ ပရိုတင်း (g)** နဲ့ လိုချင်ရင် **တစ်နေ့ ကယ်လိုရီ (kcal)** ကို ထည့်ပါ။ ပန်းတိုင် မထားချင်ရင် ကွက်လပ် ထားခဲ့ပါ။",
          "**ပန်းတိုင် သိမ်းမယ်** ကို နှိပ်ပါ။",
        ),
        tip(
          "လက်ရှိ ပန်းတိုင် တစ်ခုပဲ ရှိပါတယ်။ **ယနေ့**၊ **မှတ်တမ်း** နဲ့ **စားစဉ်** က ရက်တိုင်းကို အဲဒီပန်းတိုင်နဲ့ နှိုင်းယှဉ်ပါတယ်။",
        ),
      ],
    },
    {
      id: "diary",
      heading: "၄။ ယနေ့ နဲ့ မှတ်တမ်း",
      blocks: [
        p(
          "အက်ပ်ဖွင့်ရင် **ယနေ့** ကို အရင်ပြပါတယ်။ အဝိုင်းက ပရိုတင်းကို ပန်းတိုင်နဲ့ နှိုင်းယှဉ်ပြပြီး (ကယ်လိုရီ ပန်းတိုင် ထားရင် အတွင်းအဝိုင်းက ကယ်လိုရီ)၊ အောက်မှာ **စားထားတဲ့ ကယ်လိုရီ** နဲ့ ကာဗိုဟိုက်ဒရိတ်၊ အဆီ၊ အမျှင်ဓာတ် ကို ပြပါတယ်။ ဘေးမှာ **မနက်စာ**၊ **နေ့လယ်စာ**၊ **ညစာ**၊ **သရေစာ** လေးခု ရှိပြီး တစ်ခုချင်းမှာ မှတ်ထားတာတွေကို ကယ်လိုရီ၊ ပရိုတင်းနဲ့အတူ ပြပါတယ်။",
        ),
        list(
          "အလွတ်ဖြစ်နေတဲ့ အချိန်မှာ **မနေ့ကအတိုင်း ထပ်ထည့်မယ်** (သို့မဟုတ် အရင်ရက်) ကို တစ်ချက်နှိပ်ရုံနဲ့ အတူတူ ပြန်မှတ်နိုင်ပါတယ်။",
          "**မှတ်တမ်း** မှာ **စားသောက်မှတ်တမ်း အနှစ်ချုပ်** ကို ၇ ရက် သို့မဟုတ် ၃၀ ရက်စာ ပြပါတယ် - ပျမ်းမျှ ပရိုတင်း၊ ကယ်လိုရီ၊ ပန်းတိုင်ပြည့်တဲ့ ရက်ဆက်နဲ့ နေ့အလိုက် ဇယား။ ဘားတစ်ခုကို နှိပ်ရင် အဲဒီနေ့ကို ဖွင့်ပါတယ်။",
          "**မှတ်တမ်း** မှာ ‹ › မြှားများ သို့မဟုတ် ရက်စွဲကွက်နဲ့ အရင်ရက် ဘယ်နေ့မဆို ဖွင့်နိုင်ပြီး **ယနေ့** လိုပဲ ထည့်၊ ပြင်၊ ဖျက် နိုင်ပါတယ်။",
        ),
        note(
          "**မသိတဲ့ အာဟာရတန်ဖိုးတွေကို စုစုပေါင်းမှာ ချန်ထားပါတယ်။** လို့ ပေါ်ရင် အစားအစာ တစ်ခုခုမှာ တန်ဖိုး ကွက်လပ် ဖြစ်နေတာပါ။ ကွက်လပ်ဆိုတာ “မသိ” ဖြစ်ပြီး သုညနဲ့ မတူပါ။ အစားအစာကို ပြင်ပြီး ဖြည့်ပေးပါ။",
        ),
      ],
    },
    {
      id: "log-food",
      heading: "၅။ စားထားတာ မှတ်ခြင်း",
      blocks: [
        steps(
          "နေ့လယ်စာ လိုမျိုး အချိန်တစ်ခုဘေးက **+** ကို နှိပ်ပါ။",
          "အစားအစာ ရွေးပါ။ **မကြာခင်က ထည့်ခဲ့တာများ** ကို အရင်ပြပြီး နောက်မှ **သိမ်းထားတဲ့ အတွဲများ**၊ **ချက်နည်းများ** နဲ့ **ပါဝင်ပစ္စည်းများ** ကို ပြပါတယ်။ **အစားအစာ ရှာမယ်** မှာ “ထမင်း”၊ “peanut butter” လိုမျိုး ရှာနိုင်ပါတယ်။ မတွေ့ရင် **အစားအစာ အသစ် ထည့်မယ်** ကို ရွေးပါ။",
          "**ပမာဏ** ထည့်ပြီး **ယူနစ်** ရွေးပါ။ ယူနစ်တွေက ဂရမ်၊ ခု၊ ခွက် လိုမျိုး အစားအစာမှာ သတ်မှတ်ထားတာတွေ ဖြစ်ပါတယ်။ ဒဿမ၊ အပိုင်းကိန်း၊ မြန်မာ သို့မဟုတ် အင်္ဂလိပ် ဂဏန်း ကြိုက်တာ သုံးနိုင်ပါတယ် - ၀.၅၊ ½၊ ၁၀၀၊ 1 1/2 အားလုံး ရပါတယ်။",
          "ကယ်လိုရီ၊ ပရိုတင်း ကြိုတင်ပြချက်ကို စစ်ပြီး **မှတ်တမ်း သိမ်းမယ်** ကို နှိပ်ပါ။",
        ),
        p(
          "ခဏခဏ စားတဲ့ အစားအစာဆိုရင် **+**၊ အစားအစာ၊ **မှတ်တမ်း သိမ်းမယ်** သုံးချက်ပဲ နှိပ်ရပါတယ်။ “နေ့လယ်စာ မှာ ထမင်း ထည့်ပြီး” လိုမျိုး အတည်ပြုစာ ပေါ်လာပြီး ခဏအတွင်း **ပြန်ယူမယ်** ခလုတ် ပါပါမယ်။",
        ),
        h3("သိမ်းထားတဲ့ အတွဲ ထည့်ခြင်း"),
        p(
          "စာရင်းထဲက သိမ်းထားတဲ့ အတွဲကို ရွေးပြီး **3 ခု ထည့်မယ်** (အတွဲထဲမှာ ပါတဲ့ အရေအတွက်) ကို နှိပ်ပါ။ အစားအစာ တစ်ခုချင်းကို အဲဒီအချိန်ထဲ သီးခြားမှတ်တမ်းအဖြစ် ထည့်ပါမယ်။ [သိမ်းထားတဲ့ အတွဲများ](#saved-meals) ကို ကြည့်ပါ။",
        ),
        h3("ပြင်ခြင်း၊ ဖျက်ခြင်းနှင့် ပြန်ယူခြင်း"),
        steps(
          "မှတ်တမ်းတစ်ခုကို နှိပ်ပြီး **စားထားတာ ပြင်မယ်** ကို ဖွင့်ပါ။",
          "ပမာဏ သို့မဟုတ် ယူနစ် ပြင်ပါ၊ တခြားအစားအစာ ပြောင်းချင်ရင် **ပြန်ရွေးမယ်** ကို နှိပ်ပြီး **မှတ်တမ်း သိမ်းမယ်** ကို နှိပ်ပါ။",
          "ဖျက်ချင်ရင် **ဖျက်မယ်** ကို နှိပ်ပါ။",
        ),
        p(
          "ထည့်တာ၊ ပြင်တာ၊ ဖျက်တာ အားလုံးမှာ ခဏအတွင်း **ပြန်ယူမယ်** ကို ပြပါတယ်။ မှတ်တမ်းတိုင်းက မှတ်ခဲ့တုန်းက တန်ဖိုးကို သိမ်းထားလို့ နောက်မှ အစားအစာ ပြင်ရင်လည်း အရင်ရက်တွေ မပြောင်းပါ။",
        ),
      ],
    },
    {
      id: "foods",
      heading: "၆။ အစားအစာ စာမျက်နှာ",
      blocks: [
        p(
          "**အစားအစာ** မှာ မှတ်လို့ရတဲ့ အရာအားလုံးကို **ပါဝင်ပစ္စည်းများ**၊ **ချက်နည်းများ** နဲ့ **သိမ်းထားတဲ့ အတွဲများ** ဆိုပြီး သုံးပိုင်း ခွဲထားပါတယ်။ စာရင်းထဲမှာ ရှာနိုင်ပြီး တစ်ခုကို နှိပ်ရင် ပြင်နိုင်ပါတယ်။",
        ),
        p(
          "**အသစ်** ကို နှိပ်ပြီး **ပါဝင်ပစ္စည်း**၊ **အိမ်ချက်နည်း** သို့မဟုတ် **သိမ်းထားတဲ့ အတွဲ** ထည့်ပါ။",
        ),
        h3("အစားအစာ ဖယ်ခြင်းနှင့် ပြန်ထည့်ခြင်း"),
        p(
          "အစားအစာကို ဖွင့်ပြီး **စာရင်းထဲက ဖယ်မယ်** နဲ့ **အတည်ပြု ဖယ်မယ်** ကို နှိပ်ပါ။ အရင်မှတ်တမ်းတွေမှာ ဆက်ပြနေပါမယ်။ အဲဒါပါတဲ့ ချက်နည်း သို့မဟုတ် အတွဲက ပြန်မထည့်မချင်း အဲဒီအစားအစာကို မှတ်လို့ မရပါ။ ဖယ်ထားတာတွေကို စာရင်းအောက်ဆုံးက **ဖယ်ထားသော အစားအစာ** မှာ တွေ့နိုင်ပြီး **ပြန်ထည့်မယ်** နဲ့ ပြန်ယူနိုင်ပါတယ်။",
        ),
      ],
    },
    {
      id: "new-food",
      heading: "၇။ ပါဝင်ပစ္စည်း ထည့်ခြင်း",
      blocks: [
        p(
          "**အသစ် → ပါဝင်ပစ္စည်း** သို့မဟုတ် မှတ်နေရင်း **အစားအစာ အသစ် ထည့်မယ်** ကို နှိပ်ပြီး ဖြည့်ပါ -",
        ),
        list(
          "**အမည် (မြန်မာ)** နဲ့ လိုချင်ရင် **အင်္ဂလိပ် အမည်**။",
          "**အခြေခံပမာဏ** နဲ့ **ယူနစ်** - တန်ဖိုးတွေ ဘယ်ပမာဏအတွက်လဲ၊ ဥပမာ 100 g သို့မဟုတ် တစ်ပွဲစာ။ အညွှန်းမှာ ရေးထားတဲ့အတိုင်း ထည့်ပါ။",
          "အဲဒီပမာဏအတွက် **ကယ်လိုရီ (kcal)**၊ **ပရိုတင်း** နဲ့ သိရင် **ကာဗိုဟိုက်ဒရိတ်**၊ **အဆီ**၊ **အမျှင်ဓာတ်**။ မသိရင် ကွက်လပ်ထားပါ။ တကယ် သုည ဖြစ်မှသာ 0 ထည့်ပါ။",
          "**အချက်အလက် ရင်းမြစ်** နဲ့ **ရင်းမြစ် အသေးစိတ်** - ထုတ်ကုန်အညွှန်း လိုမျိုး တန်ဖိုးတွေ ဘယ်ကရလဲ၊ မှတ်ချက် သို့မဟုတ် လင့်ခ်နဲ့။",
        ),
        h3("တန်ဖိုး ဖြည့်နည်း သုံးမျိုး"),
        list(
          "**အညွှန်းကနေ** - ထုပ်ပိုးမှုပေါ်က တန်ဖိုးတွေကို ရိုက်ထည့်ပါ။",
          "**USDA FoodData Central မှာ ရှာမယ်** - အမည်နဲ့ရှာပြီး ကိုက်ညီတာ ရွေးရင် တန်ဖိုးတွေ ကူးထည့်ပေးပါတယ်။ အင်တာနက် လိုပါတယ်။",
          "**AI နဲ့ ဖြည့်မယ်** - အမည် ရိုက်ပြီး **AI နဲ့ ဖြည့်မယ်** ကို နှိပ်ပါ။ Gemini က တန်ဖိုး ခန့်မှန်းပေးပါတယ်။ မသိမ်းခင် စစ်ပြီး ပြင်ပါ။ [AI အကူအညီ](#ai) ကို ကြည့်ပါ။",
        ),
        h3("အိမ်သုံး အတိုင်းအတာ"),
        p(
          "ဂရမ်နဲ့ ကီလိုဂရမ် (သို့မဟုတ် မီလီလီတာနဲ့ လီတာ) ကို အလိုအလျောက် ပြောင်းတွက်ပါတယ်။ ခွက်၊ ဇွန်း၊ ခု၊ ချပ်၊ ဘူး သို့မဟုတ် တစ်ပွဲစာနဲ့ မှတ်ချင်ရင် **အိမ်သုံး အတိုင်းအတာ** အောက်က **အိမ်သုံး ယူနစ် ထည့်မယ်** ကို နှိပ်ပြီး ယူနစ်ရွေးကာ **1 ခွက် နဲ့ ညီမျှတဲ့ ပမာဏ** လိုမျိုး ထည့်ပါ။ ဥပမာ ထမင်း ၁ ခွက် = 158 g။",
        ),
      ],
    },
    {
      id: "recipes",
      heading: "၈။ အိမ်ချက်နည်းများ",
      blocks: [
        p(
          "ချက်နည်းက ကိုယ်ချက်တဲ့ ဟင်းတစ်ခွက်ရဲ့ အာဟာရကို ပါဝင်ပစ္စည်းတွေကနေ တွက်ပေးပါတယ်။ သိမ်းပြီးရင် တခြားအစားအစာလိုပဲ မှတ်နိုင်ပါတယ်။",
        ),
        steps(
          "**အသစ် → အိမ်ချက်နည်း** ကို နှိပ်ပြီး **အမည် (မြန်မာ)** နဲ့ လိုချင်ရင် **အင်္ဂလိပ် အမည်** ထည့်ပါ။",
          "**ပါဝင်ပစ္စည်းများ** အောက်မှာ တစ်ခုချင်းအတွက် **ပါဝင်ပစ္စည်း ထည့်မယ်** ကို နှိပ်ပြီး သုံးခဲ့တဲ့ ဂရမ် ထည့်ပါ။ ဟင်းချက်ဆီနဲ့ ဆော့စ်တွေလည်း ထည့်ပါ။ မရှိသေးတဲ့ ပါဝင်ပစ္စည်းကို အဲဒီမှာတင် အသစ်ထည့်နိုင်ပါတယ်။",
          "သိရင် **ချက်ပြီး စုစုပေါင်း အလေးချိန် (g)** နဲ့ **စုစုပေါင်း အပိုင်း အရေအတွက်** ကို ထည့်ပါ။",
          "**သိမ်းမယ်** ကို နှိပ်ပါ။ ချက်နည်းက **အစားအစာ → ချက်နည်းများ** မှာ ပေါ်ပါမယ်။",
        ),
        p(
          "ချက်ပြီး အလေးချိန် ထည့်ထားရင် ပန်းကန်ထဲက ဂရမ်ကို မှတ်ပါ။ အပိုင်း အရေအတွက် ထည့်ထားရင် အပိုင်းနဲ့ မှတ်ပါ။ နှစ်ခုလုံး မထည့်ရင် ပါဝင်ပစ္စည်းတွေရဲ့ အစိမ်းအလေးချိန်နဲ့ တွက်ပါတယ်။ ပါဝင်ပစ္စည်း တစ်ခုကို ပြင်ရင် အဲဒါပါတဲ့ ချက်နည်းတွေကို ပြန်တွက်ပေးပါတယ်။",
        ),
        h3("ချက်နည်းစာသားကနေ AI နဲ့ ဖြည့်ခြင်း"),
        steps(
          "ချက်နည်း ပုံစံထဲမှာ **ချက်နည်း စာသားကနေ AI နဲ့ ဖြည့်မယ်** ကို နှိပ်ပါ။",
          "**ချက်နည်းအပြည့်အစုံ** မှာ ပါဝင်ပစ္စည်းတိုင်းနဲ့ ပမာဏ (ဆီနဲ့ ဆော့စ်အပါအဝင်)၊ ချက်ပုံနဲ့ သိရင် ချက်ပြီး အလေးချိန်ကို ကူးထည့် သို့မဟုတ် ရိုက်ထည့်ပါ။",
          "**အစားအစာ ခန့်မှန်းမယ်** ကို နှိပ်ပါ။ ပါဝင်ပစ္စည်းတွေကို ဖြည့်ပေးပြီး အစားအစာထဲ မရှိသေးတာတွေကို ပါဝင်ပစ္စည်းအသစ်အဖြစ် ထည့်ပေးပါတယ်။",
          "အားလုံး စစ်ပြီး မှားတာ ပြင်ကာ **သိမ်းမယ်** ကို နှိပ်ပါ။",
        ),
      ],
    },
    {
      id: "saved-meals",
      heading: "၉။ သိမ်းထားတဲ့ အတွဲများ",
      blocks: [
        p(
          "သိမ်းထားတဲ့ အတွဲဆိုတာ ပုံမှန်စားနေကျ မနက်စာ လိုမျိုး အတူတူ စားလေ့ရှိတဲ့ အစားအစာ အစုကို တစ်ခါတည်း မှတ်ဖို့ ဖြစ်ပါတယ်။",
        ),
        steps(
          "**အသစ် → သိမ်းထားတဲ့ အတွဲ** ကို နှိပ်ပါ။",
          "**အမည်** ပေးပြီး အစားအစာ တစ်ခုချင်းအတွက် **အစားအစာ ထည့်မယ်** ကို နှိပ်ကာ ပမာဏနဲ့ ယူနစ် သတ်မှတ်ပါ (အများဆုံး ၃၀ ခု)။",
          "**သိမ်းမယ်** ကို နှိပ်ပါ။ **အစားအစာ → သိမ်းထားတဲ့ အတွဲများ** မှာ ပေါ်ပါမယ်။",
        ),
        p(
          "သုံးချင်ရင် **ယနေ့** မှာ အချိန်တစ်ခုရဲ့ **+** ကို နှိပ်ပြီး ရွေးပါ။ အစားအစာ တစ်ခုချင်းက သီးခြားမှတ်တမ်း ဖြစ်လို့ တစ်ခုချင်း ပြင်၊ ဖျက်နိုင်ပါတယ်။ အတွဲကို ဖျက်လိုက်လည်း မှတ်ပြီးသား မှတ်တမ်းတွေ မပျက်ပါ။",
        ),
      ],
    },
    {
      id: "menu",
      heading: "၁၀။ အပတ်စဉ် စားစဉ်",
      blocks: [
        p(
          "**စားစဉ်** မှာ တစ်ပတ် (တနင်္လာမှ တနင်္ဂနွေ) စာ ကြိုတင် စီစဉ်နိုင်ပါတယ်။ **အရင်အပတ်**၊ **နောက်အပတ်** နဲ့ **ဒီအပတ်** နဲ့ ပြောင်းပါ။ ဖုန်းမှာ တစ်ရက်ချင်း ပြပြီး မျက်နှာပြင်ကျယ်ရင် တစ်ပတ်လုံးကို ကော်လံလိုက် ပြပါတယ်။",
        ),
        h3("စားစဉ် စီစဉ်ခြင်း"),
        steps(
          "အလွတ် (**မစီစဉ်ရသေးပါ**) သို့မဟုတ် စီစဉ်ပြီးသား အချိန်တစ်ခုကို နှိပ်ပါ။",
          "**ဘာစားမလဲ** အောက်မှာ ပမာဏနဲ့ အစားအစာ၊ သိမ်းထားတဲ့ အတွဲ သို့မဟုတ် **ဟင်းလျာအမည်** ကို ရွေးပါ။",
          "အဲဒီအချိန်မှာ ရှိပြီးသားဆိုရင် **ထပ်ထည့်မယ်** သို့မဟုတ် **အားလုံး အစားထိုးမယ်** ကို ရွေးပါ။",
          "**သိမ်းမယ်** ကို နှိပ်ပါ။",
        ),
        p(
          "တစ်ကြိမ်စာမှာ အများဆုံး လေးမျိုး ထည့်နိုင်ပါတယ်။ အဲဒီမှာပဲ တစ်ခုကို **ဖယ်မယ်**၊ **ဒီအချိန်ကို ရှင်းမယ်** သို့မဟုတ် တစ်ပတ်တည်းက တခြားအချိန်နဲ့ **နေရာလဲမယ်** လုပ်နိုင်ပါတယ်။",
        ),
        h3("စုစုပေါင်း"),
        p(
          "ရက်တိုင်းမှာ **တစ်နေ့တာ စားစဉ်စုစုပေါင်း** ကို နေ့စဉ်ပန်းတိုင်နဲ့ နှိုင်းယှဉ်ပြပြီး တစ်ပတ်အတွက် **တစ်ပတ်စာ စားစဉ်စုစုပေါင်း** ကို ပြပါတယ်။ ရိုက်ထည့်ထားတဲ့ ဟင်းလျာအမည်တွေမှာ အာဟာရတန်ဖိုး မရှိလို့ စုစုပေါင်းမှာ ဘယ်နှခု ချန်ထားလဲ ပြပါတယ်။",
        ),
        h3("စားစဉ်ကနေ မှတ်တမ်းထဲ"),
        p(
          "စီစဉ်ထားတဲ့ အချိန်မှာ **စားပြီးတာ မှတ်မယ်** ကို နှိပ်ပါ။ စီစဉ်ထားတဲ့ အစားအစာနဲ့ ပမာဏ သို့မဟုတ် အတွဲကို ဖြည့်ထားပြီးသား ဖွင့်ပေးလို့ စစ်ပြီး သိမ်းရုံပါပဲ။ ရိုက်ထည့်ထားတဲ့ ဟင်းလျာအမည်ဆိုရင် အဲဒီအမည်နဲ့ အစားအစာထဲမှာ ရှာပေးပါတယ်။",
        ),
        h3("ရွေးချယ်စရာများ"),
        list(
          "**ဆက်တင် → စားစဉ် ဆက်တင်များ → မနက်စာ အကွက်ကို ဖျောက်ထားမယ်** က စားစဉ်ထဲက မနက်စာကို ဖျောက်ထားပြီး **ယနေ့** နဲ့ **မှတ်တမ်း** မှာလည်း ဘာမှ မမှတ်ရသေးရင် ဖျောက်ထားပါတယ်။",
          "**ဆက်တင် → စားစဉ် ဆက်တင်များ → စားစဉ်အတွက် အချိန်ဇုန်** က စားစဉ်မှာ ဘယ်နေ့ကို ဒီနေ့လို့ ယူမလဲ သတ်မှတ်ပါတယ်။",
          "အင်တာနက်မရှိချိန် ပြင်ထားတာတွေကို ဒီစက်မှာ သိမ်းထားပြီး ပြန်ချိတ်မိရင် တင်ပေးပါတယ်။",
        ),
      ],
    },
    {
      id: "ai",
      heading: "၁၁။ AI အကူအညီ",
      blocks: [
        p(
          "AI က ပါဝင်ပစ္စည်းရဲ့ တန်ဖိုးကို အမည်ကနေ (**AI နဲ့ ဖြည့်မယ်**)၊ ချက်နည်းကို စာသားကနေ (**ချက်နည်း စာသားကနေ AI နဲ့ ဖြည့်မယ်**) ခန့်မှန်းပေးပါတယ်။ Google Gemini ကို သုံးပါတယ်။ မဖြစ်မနေ မဟုတ်ပါ။ အမြဲ ကိုယ်တိုင် ဖြည့်နိုင်ပါတယ်။",
        ),
        h3("AI ဖွင့်ခြင်း"),
        p("**ဆက်တင် → AI အကူအညီ** ကို ဖွင့်ပြီး တစ်နည်းနည်း ရွေးပါ -"),
        list(
          "**ကိုယ်ပိုင် Gemini API key** - **Google AI Studio မှ key အခမဲ့ ရယူမယ်** ကို နှိပ်ပြီး key ကို ကူးကာ **Gemini API key** မှာ ထည့်ပြီး **Key သိမ်းမယ်** ကို နှိပ်ပါ။ Key ကို စာဝှက်ပြီး သိမ်းလို့ ပြန်ကြည့်လို့ မရပါ။ နောက်ဆုံး စာလုံး ၄ လုံးသာ ပြပါတယ်။ ပြောင်းချင်ရင် **Key အသစ်ဖြင့် အစားထိုးမယ်** သို့မဟုတ် **Gemini key ဖယ်မယ်** ကို သုံးပါ။",
          "**ဝင်ခွင့် PIN (ဂဏန်း ၆ လုံး)** - စားမှတ် ပိုင်ရှင်က PIN ပေးထားရင် ထည့်ပြီး **ချိတ်ဆက်မယ်** ကို နှိပ်ပါ။ PIN နဲ့ တစ်နေ့ AI ၁၀၀ ကြိမ်အထိ သုံးနိုင်ပါတယ်။ အရေအတွက်ကို UTC ည ၁၂ နာရီ (မြန်မာစံတော်ချိန် မနက် ၆ နာရီခွဲ) မှာ ပြန်စပါတယ်။ PIN ၅ ကြိမ် မှားရင် မိနစ် ၁၅ ပိတ်ထားပါမယ်။",
        ),
        p(
          "နှစ်မျိုးလုံး ရှိရင် ကိုယ်ပိုင် key ကို အရင်သုံးပါတယ်။ အပေါ်က အခြေအနေပြစာမှာ ဘာသုံးနေလဲ သို့မဟုတ် AI ပိတ်ထားလား ပြပါတယ်။",
        ),
        h3("ဘာတွေ ပို့သလဲ"),
        p(
          "သင်ပို့တဲ့ အစားအစာ အမည် သို့မဟုတ် ချက်နည်းစာသားနဲ့ ဘာသာစကားကိုသာ Gemini ဆီ ပို့ပါတယ်။ မှတ်တမ်း၊ ပန်းတိုင်၊ အီးမေးလ် တို့ကို ဘယ်တော့မှ မပို့ပါ။",
        ),
        note(
          "AI တန်ဖိုးတွေက ခန့်မှန်းချက်သာ ဖြစ်ပါတယ်။ မသိမ်းခင် အမြဲ စစ်ပြီး ပြင်ပါ။ အထူးသဖြင့် ဆီ၊ ပမာဏနဲ့ အစိမ်း/ချက်ပြီး အလေးချိန်ကို ဂရုစိုက်ပါ။",
        ),
        h3("တွေ့ရတတ်တဲ့ စာများ"),
        list(
          "**AI သုံးဖို့ ဆက်တင်မှာ Gemini key သို့မဟုတ် PIN ထည့်ပါ။** - AI မဖွင့်ရသေးပါ။ **AI ဆက်တင် ဖွင့်မယ်** ကို နှိပ်ပါ။",
          "**ဒီနေ့အတွက် AI အသုံးပြုခွင့် ပြည့်သွားပါပြီ။** - PIN ရဲ့ တစ်နေ့စာ ပြည့်သွားပါပြီ။ မနက်ဖြန် ထပ်စမ်းပါ သို့မဟုတ် ကိုယ်ပိုင် key ထည့်ပါ။",
          "**Gemini က ဒီ key ကို လက်မခံပါ။** - Key မှားရိုက်ထားတာ သို့မဟုတ် ပိတ်ထားတာပါ။ ပြန်ကူးထည့်ပါ။",
          "**သင့် Gemini key ရဲ့ အသုံးပြုခွင့် ကုန်သွားပါပြီ။** - ကိုယ်ပိုင် key က Google ရဲ့ ကန့်သတ်ချက် ပြည့်သွားပါပြီ။ နောက်မှ စမ်းပါ။",
          "**အစားအစာ အမည်ကို ပိုတိတိကျကျ ရေးပြီး ထပ်စမ်းပါ။** - “ထမင်း” အစား “ကြက်ဥ ထမင်းကြော်” လိုမျိုး အသေးစိတ် ရေးပါ။",
        ),
      ],
    },
    {
      id: "chat",
      heading: "၁၂။ ChatGPT သို့မဟုတ် Claude မှ စားစဉ် သုံးခြင်း",
      blocks: [
        p(
          "အပတ်စဉ် စားစဉ်ကို ChatGPT သို့မဟုတ် Claude နဲ့ ချိတ်ပြီး “နောက်အပတ် ညစာတွေကို ငါ့ချက်နည်းတွေနဲ့ စီစဉ်ပေး” လိုမျိုး chat ထဲကနေ ကြည့်ခိုင်း၊ စီစဉ်ခိုင်း နိုင်ပါတယ်။",
        ),
        steps(
          "ChatGPT သို့မဟုတ် Claude ရဲ့ connector ဆက်တင်ကို ဖွင့်ပြီး ဒီလိပ်စာနဲ့ custom connector ထည့်ပါ - **{origin}/mcp**",
          "Chat က စားမှတ် အကောင့်ဝင်တဲ့ စာမျက်နှာကို ဖွင့်ပေးပါမယ်။ စားမှတ် အကောင့်နဲ့ ဝင်ပါ။",
          "အကောင့် အီးမေးလ်နဲ့ တောင်းထားတဲ့ ခွင့်ပြုချက် - **စားစဉ်ကို ကြည့်ရန်**၊ **အစားအစာ၊ ချက်နည်းနဲ့ သိမ်းထားတဲ့ အတွဲတွေကို ကြည့်ရန်** နဲ့ ရရှိနိုင်ရင် **စားစဉ်ကို ပြင်ဆင်သိမ်းဆည်းရန်** ကို စစ်ပါ။",
          "**ခွင့်ပြုမယ်** ကို ရွေးပါ။ Chat က ကြည့်ရုံပဲ ဆိုရင် **ကြည့်ဖို့ပဲ ခွင့်ပြုမယ်** ကို ရွေးပါ။",
        ),
        p(
          "Chat က အပတ်စဉ် စားစဉ်နဲ့ အစားအစာ၊ ချက်နည်း၊ သိမ်းထားတဲ့ အတွဲတွေရဲ့ အမည်နဲ့ ယူနစ်ကိုသာ မြင်ရပါတယ်။ နေ့စဉ်မှတ်တမ်း၊ ပန်းတိုင်၊ AI key တို့ကို ဘယ်တော့မှ မမြင်ရပါ။",
        ),
        p(
          "ဖြုတ်ချင်ရင် **ဆက်တင် → ချိတ်ဆက်ထားသော အက်ပ်များ** မှာ **ChatGPT ချိတ်ဆက်မှု ဖြုတ်မယ်** သို့မဟုတ် **Claude ချိတ်ဆက်မှု ဖြုတ်မယ်** ကို နှိပ်ပါ။ ခွင့်ပြုချက် ထပ်ပေးချင်ရင် chat ကနေ ပြန်ချိတ်ပါ။",
        ),
        tip("အကောင့်ဝင်တဲ့ စာမျက်နှာမှာ ချိတ်ဆက်မှု သက်တမ်းကုန်သွားနိုင်တယ်လို့ ပြရင် chat ထဲကနေ ပြန်စပါ။"),
      ],
    },
    {
      id: "install",
      heading: "၁၃။ စက်ပေါ်မှာ အက်ပ်အဖြစ် ထည့်သွင်းခြင်း",
      blocks: [
        p(
          "စားမှတ်ကို browser ထဲမှာ သုံးနိုင်ပေမယ့် ထည့်သွင်းထားရင် ပင်မမျက်နှာပြင် သို့မဟုတ် Dock မှာ အိုင်ကွန်ပေါ်လာပြီး ပုံမှန်အက်ပ်လို မျက်နှာပြင်အပြည့် ဖွင့်နိုင်ပါတယ်။ အကောင့်ဝင်တဲ့ စာမျက်နှာ သို့မဟုတ် **ဆက်တင် → အသုံးပြုပုံ** မှာ **အက်ပ် ထည့်သွင်းမယ်** ကို နှိပ်ရင် သင့်စက်နဲ့ ကိုက်ညီတဲ့ အဆင့်တွေကို ပြပါမယ်။",
        ),
        h3("iPhone သို့မဟုတ် iPad (Safari)"),
        steps(
          "စားမှတ်ကို Safari မှာ ဖွင့်ပြီး **Share** ကို နှိပ်ပါ။ မတွေ့ရင် Page Menu ထဲက Share ကို ရွေးပါ။",
          "**Add to Home Screen** ကို ရွေးပါ။ မတွေ့ရင် Share မီနူးအောက်က **Edit Actions** ကို နှိပ်ပါ။",
          "**Open as Web App** ပေါ်ရင် ဖွင့်ပြီး **Add** ကို နှိပ်ပါ။",
        ),
        h3("Android (Chrome)"),
        steps(
          "စားမှတ်ကို Chrome မှာ ဖွင့်ပြီး အစက်သုံးစက် မီနူးကို နှိပ်ပါ။",
          "**Install app** သို့မဟုတ် **Add to Home screen** ကို ရွေးပါ။",
          "အတည်ပြုပြီး ပင်မမျက်နှာပြင်က စားမှတ်ကို ဖွင့်ပါ။",
        ),
        h3("Mac (Safari)"),
        steps(
          "macOS Sonoma သို့မဟုတ် ပိုသစ်တဲ့ macOS မှာ စားမှတ်ကို Safari နဲ့ ဖွင့်ပါ။",
          "**File** သို့မဟုတ် **Share** မီနူးက **Add to Dock** ကို ရွေးပါ။",
          "**Add** ကို နှိပ်ပြီး Dock သို့မဟုတ် Applications ကနေ စားမှတ်ကို ဖွင့်ပါ။",
        ),
        h3("Windows၊ Mac သို့မဟုတ် Linux (Chrome / Edge)"),
        steps(
          "စားမှတ်ကို Chrome သို့မဟုတ် Edge နဲ့ ဖွင့်ပါ။",
          "လိပ်စာဘားက ထည့်သွင်းတဲ့ ပုံသင်္ကေတကို နှိပ်ပါ။ ဘရောက်ဇာ မီနူးထဲမှာလည်း **Install** ကို ရှာနိုင်ပါတယ်။",
          "အတည်ပြုပြီး အက်ပ်စာရင်းကနေ စားမှတ်ကို ဖွင့်ပါ။",
        ),
      ],
    },
    {
      id: "offline",
      heading: "၁၄။ အင်တာနက်မရှိဘဲ သုံးခြင်းနှင့် အပ်ဒိတ်",
      blocks: [
        p(
          "စားမှတ်က မှတ်တမ်း၊ အစားအစာနဲ့ စားစဉ်ကို သင့်စက်ပေါ်မှာ မိတ္တူ သိမ်းထားပါတယ်။ အင်တာနက်မရှိလည်း အက်ပ်ဖွင့်၊ မှတ်၊ ပြင်၊ စီစဉ် နိုင်ပါတယ်။ **အော့ဖ်လိုင်း ဖြစ်နေပါတယ်။ ပြောင်းလဲမှုတွေကို ဒီစက်မှာ သိမ်းထားပြီး ပြန်ချိတ်မိရင် ပို့ပါမယ်။** လို့ ပြပါမယ်။ အင်တာနက် ပြန်ရရင် ပြောင်းလဲမှုတွေကို အလိုအလျောက် တင်ပေးပါတယ်။ အကောင့်ထွက်ရင် စက်ပေါ်က မိတ္တူကို ဖျက်ပါတယ်။",
        ),
        h3("မသိမ်းနိုင်ခဲ့ရင်"),
        p(
          "ပြောင်းလဲမှု တစ်ခုကို မသိမ်းနိုင်ရင် **ပြောင်းလဲမှုကို မသိမ်းနိုင်ပါ။** လို့ ပြပါမယ်။ **ထပ်စမ်းမယ်** ကို နှိပ်ပါ၊ သို့မဟုတ် **ပယ်မယ်** ကို နှိပ်ပြီး ပြန်ပြင်ပါ။ မှတ်တမ်း ဖွင့်မရရင် **ပြန်ဖွင့်မယ်** ကို နှိပ်ပါ။",
        ),
        h3("အပ်ဒိတ်များ"),
        p(
          "ဗားရှင်းအသစ် ရလာရင် **စားမှတ် ဗားရှင်းအသစ် ရပါပြီ။** နဲ့ **အခု အပ်ဒိတ်လုပ်မယ်** ကို ပြပါမယ်။ တခြား window မှာ အပ်ဒိတ်ပြီးသွားရင် ပြောတဲ့အတိုင်း ပြန်ဖွင့်ပါ။",
        ),
        note("ပြောင်းလဲမှုအားလုံး တင်ပြီးဖြစ်အောင် အင်တာနက်ရှိချိန်မှာသာ အကောင့်ထွက်ပါ။"),
      ],
    },
    {
      id: "account",
      heading: "၁၅။ သင့်ဒေတာနှင့် အကောင့်",
      blocks: [
        p("အားလုံးကို **ဆက်တင် → အကောင့်** မှာ တွေ့နိုင်ပါတယ်။"),
        list(
          "**JSON ဖိုင် ထုတ်မယ်** သို့မဟုတ် **CSV ဖိုင် ထုတ်မယ်** - ဒေတာအားလုံးကို ဒေါင်းလုဒ်လုပ်ပါ။ JSON က အပြည့်အစုံ ဖြစ်ပြီး CSV ကို spreadsheet မှာ ဖွင့်နိုင်ပါတယ်။",
          "**စကားဝှက် ပြန်သတ်မှတ်မယ်** - အီးမေးလ်ဆီ လင့်ခ် ပို့ပေးပါတယ်။ Google နဲ့ ဝင်တဲ့ အကောင့်မှာ မပြပါ။",
          "**အကောင့် ထွက်မယ်** - အကောင့်ထွက်ပြီး ဒီစက်ပေါ်က မှတ်တမ်းမိတ္တူကို ဖျက်ပါတယ်။",
          "**အကောင့်ဖျက်မယ်** - အကောင့်၊ မှတ်တမ်း၊ အစားအစာ၊ စားစဉ်၊ AI key နဲ့ အက်ပ်ချိတ်ဆက်မှုများ အပြီးအပိုင် ပျက်ပါမယ်။ လိုအပ်ရင် ဖိုင်အရင်ထုတ်ပြီး စကားဝှက် ထည့်ကာ **အကောင့်ကို အပြီးအပိုင် ဖျက်မယ်** ကို နှိပ်ပါ။ Google အကောင့်ဆိုရင် **Google နဲ့ အတည်ပြုပြီး ဖျက်မယ်** ကို နှိပ်ပြီး Google အကောင့် အတူတူကို ရွေးပါ။",
        ),
        p(
          "သင့်မှတ်တမ်းကို သင့်အကောင့်တစ်ခုတည်းက ကြည့်နိုင်ပါတယ်။ ဘာသိမ်းသလဲ၊ ဘယ်သူ လုပ်ဆောင်သလဲ၊ ဘယ်လောက်ကြာ ထားသလဲ ဆိုတာ [ကိုယ်ရေးအချက်အလက် မူဝါဒ](/privacy) နဲ့ [ဝန်ဆောင်မှု စည်းမျဉ်းများ](/terms) မှာ ကြည့်ပါ။",
        ),
      ],
    },
    {
      id: "faq",
      heading: "၁၆။ ပြဿနာ ဖြေရှင်းခြင်း",
      blocks: [
        h3("“ဒီယူနစ်ကို ပြောင်းတွက်လို့မရသေးပါ”"),
        p(
          "အဲဒီအစားအစာမှာ အဲဒီယူနစ်အတွက် အချိုး မရှိသေးပါ။ တခြားယူနစ် ရွေးပါ သို့မဟုတ် အစားအစာထဲက **အိမ်သုံး အတိုင်းအတာ** မှာ ထည့်ပါ။",
        ),
        h3("စုစုပေါင်း နည်းနေသလိုပဲ"),
        p(
          "**မသိတဲ့ အာဟာရတန်ဖိုးတွေကို စုစုပေါင်းမှာ ချန်ထားပါတယ်။** လို့ ပေါ်ရင် အစားအစာ တစ်ခုမှာ ကယ်လိုရီ သို့မဟုတ် ပရိုတင်း ကွက်လပ် ဖြစ်နေပါတယ်။ အညွှန်းကနေ သို့မဟုတ် AI နဲ့ ဖြည့်ပါ။",
        ),
        h3("AI ခလုတ်တွေ အလုပ်မလုပ်ဘူး"),
        p(
          "AI အတွက် အင်တာနက်နဲ့ Gemini key သို့မဟုတ် ဝင်ခွင့် PIN လိုပါတယ်။ [AI အကူအညီ](#ai) ကို ကြည့်ပါ။",
        ),
        h3("အစားအစာ စာရင်း အလွတ်ဖြစ်နေတယ်"),
        p(
          "အကောင့်အသစ်တွေက အလွတ်နဲ့ စပါတယ်။ **အခြေခံ အစားအစာများ ထည့်မယ်** ကို နှိပ်ပါ သို့မဟုတ် ကိုယ်တိုင် ထည့်ပါ။ [အခြေခံ အစားအစာများနဲ့ စခြင်း](#starter-foods) ကို ကြည့်ပါ။",
        ),
        h3("“တစ်ခုခု မှားသွားပါတယ်”"),
        p(
          "**ပြန်ဖွင့်မယ်** ကို နှိပ်ပါ။ သိမ်းပြီးသား မှတ်တမ်းတွေ မပျောက်ပါ။ အမှားကို ပြင်နိုင်အောင် အလိုအလျောက် သတင်းပို့ပါတယ်။",
        ),
        h3("အကူအညီ ထပ်လိုသေးရင်"),
        p(
          "[ကိုယ်ရေးအချက်အလက် မူဝါဒ](/privacy) ထဲက အီးမေးလ်ကို ဆက်သွယ်ပါ။ ဘာလုပ်နေတုန်းလဲ၊ ဘာဖြစ်မယ်ထင်လဲ၊ ဘာမြင်ရလဲ ရေးပေးပါ။",
        ),
        note(
          "စားမှတ်က အာဟာရ ခန့်မှန်းချက်သာ ပေးပြီး ဆေးပညာ အကြံဉာဏ် မဟုတ်ပါ။ ကျန်းမာရေး သို့မဟုတ် အစားအသောက်အကြောင်း ဆရာဝန် သို့မဟုတ် အာဟာရပညာရှင်နဲ့ တိုင်ပင်ပါ။",
        ),
      ],
    },
  ],
};

export const guideDocuments: Record<Language, GuideDocument> = { en, my };
