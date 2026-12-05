import type { Language } from "@/i18n/messages";

// The user guide at /guide. Keep it in step with the app: button names are
// quoted from src/i18n/messages.ts and src/i18n/labels.ts, and both languages
// must keep the same sections and block shapes (tests/guide.test.ts checks).
//
// Inline markup: **bold** for on-screen names, [text](href) for links, and
// {origin} for this site's address (filled in when the page renders).

export const guideUpdated = "2026-12-05";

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
  updated: "Last updated 5 December 2026",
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
          "Enter your email address and a password of at least 6 characters. Tap **Show characters** to check what you typed. Or skip the password: tick the device option in the next step first, then tap **Continue with Google** and choose your Google account.",
          "Decide whether this is your own device. Tick **This is my own device. Keep my diary here so it works without internet.** only on a phone or computer that you alone use.",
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
          "SarHmat works in Burmese (မြန်မာ) and English. Switch with the globe control on the sign-in screen, at the top of this guide, or in **Settings → Preferences → Language**. When you are signed in, your choice is saved to your account and follows you to other devices.",
        ),
        h3("Find your way around"),
        p(
          "Five tabs sit at the bottom of the screen on a phone and down the side on a wider screen:",
        ),
        list(
          "**Today**: today’s diary, totals and progress toward your goals.",
          "**Foods**: your ingredients, recipes and saved meals.",
          "**History**: any earlier day, plus 7- and 30-day trends.",
          "**Menu**: a weekly meal plan.",
          "**Settings**: goals, language, AI features, offline use and your account.",
        ),
      ],
    },
    {
      id: "install",
      heading: "2. Install SarHmat on your device",
      blocks: [
        p(
          "SarHmat runs in the browser, but installing it puts an icon on your Home Screen or Dock and opens it full screen like an ordinary app. On the sign-in screen or in **Settings → Use without internet**, tap **Install app** for steps tailored to your device.",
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
      id: "goals",
      heading: "3. Set your daily goals",
      blocks: [
        p(
          "The first time you open **Today**, SarHmat asks you to **Set your daily goal**. You can add it there or tap **Not now** and do it later.",
        ),
        steps(
          "Open **Settings** and find **Daily goals**.",
          "Choose a **Start date**. The goal applies from that day until you save a newer one, so earlier days keep the goal you had then.",
          "Enter **Daily protein (g)** and, if you want, **Daily calories (kcal)**. Leave a box blank for no goal.",
          "Tap **Save goals**.",
        ),
        tip(
          "Changing your goal never rewrites history. History and the weekly menu compare each day with the goal that applied on that date.",
        ),
      ],
    },
    {
      id: "today",
      heading: "4. The Today screen",
      blocks: [
        p(
          "**Today** shows the date, your protein progress (for example “28 g to reach your goal” or “Protein goal reached”), **Calories logged**, and four meals: **Breakfast**, **Lunch**, **Dinner** and **Snack**. Each meal lists what you logged with its calories and protein.",
        ),
        p("The buttons at the top of the screen:"),
        list(
          "**Log food**: add a food to a meal.",
          "**Log meal**: log a saved meal in one step. It appears once you have a saved meal.",
          "**New**: create an ingredient, a recipe, an AI estimate from recipe text, or a saved meal.",
        ),
        h3("The status line under the title"),
        list(
          "**All changes saved**: everything is on the server.",
          "**Saving…** or **Saved on this device · uploads when online**: a change is waiting to upload.",
          "**Offline · showing what's saved on this device**: you’re offline; you can keep logging.",
          "**Not saved yet**: a change was rejected. See [Offline use and syncing](#offline).",
        ),
        note(
          "If a total shows **Totals exclude unknown nutrient values.**, at least one food has a blank value. Blank means unknown, which is different from zero. Edit the food to fill it in.",
        ),
      ],
    },
    {
      id: "log-food",
      heading: "5. Log what you eat",
      blocks: [
        steps(
          "On **Today** or **History**, tap **Log food**, or tap **Log Lunch** (or another meal) under that meal.",
          "Search for the food in **Search foods**, for example “rice” or “peanut butter”. Foods you logged recently appear under **Recently logged**.",
          "Pick the food. If it isn’t there, choose **Add a new food** (see [Add your own food](#new-food)).",
          "Enter the **Amount** and choose a **Unit**. Amounts can be decimals or fractions, in English or Burmese digits: 0.5, ½, ၁၀၀ and 1 1/2 all work.",
          "Check the **Meal** and the calories and protein preview, then tap **Save entry**.",
        ),
        p(
          "A message confirms the entry, for example “Rice logged to Lunch”, with an **Undo** button for six seconds.",
        ),
        h3("Repeat a meal"),
        p(
          "When a meal is empty, SarHmat offers to copy the same meal from the latest earlier day in the last 30 days, for example **Repeat yesterday (3)**. One tap logs every item. Each copy uses the food’s current values, so a corrected label is picked up automatically.",
        ),
        h3("Log a saved meal"),
        p(
          "Tap **Log meal**, pick a saved meal, choose which meal to log it to, adjust any amounts, and save. It goes on the day you are viewing, and every item is logged together. See [Saved meals](#saved-meals).",
        ),
        h3("Log a different day"),
        p(
          "Open **History**, pick the date and tap **Log food** there. The entry goes on that day.",
        ),
        tip(
          "If you leave the editor to check something, such as **View calculations and units**, a **Resume food entry** button brings you back with your entry as you left it.",
        ),
      ],
    },
    {
      id: "edit-entries",
      heading: "6. Edit, delete and undo",
      blocks: [
        steps(
          "Tap any entry in a meal to open **Edit food entry**.",
          "Change the amount, unit, meal or food (**Choose another**), then tap **Save entry**.",
          "To remove it, tap **Delete**, then **Confirm deletion**.",
        ),
        p(
          "Logging, editing and deleting all show **Undo** for six seconds. Undo restores exactly what was there before.",
        ),
        h3("Old entries keep their values"),
        p(
          "Each entry keeps the nutrition values it was logged with. If you later correct a food, past days don’t change. When an entry is opened, the editor shows **Previous** and **Current** values and lets you choose **Use current values** to recalculate it with the latest label.",
        ),
      ],
    },
    {
      id: "foods",
      heading: "7. The Foods library",
      blocks: [
        p(
          "**Foods** holds everything you can log, in three tabs: **Ingredients**, **Recipes** and **Meals** (saved meals). Search the list, or use **Sort by** to switch between **A–Z** and **Recently used**.",
        ),
        p(
          "SarHmat starts with common foods whose values come from USDA FoodData Central. You can edit any of them for your own portions or brands.",
        ),
        h3("Edit a food"),
        steps(
          "Tap a food to see its details, then choose **Edit food**.",
          "Change the name, values or household measurements and tap **Save**.",
          "For a starter food you changed, **Restore defaults** brings back the original values for future entries.",
        ),
        h3("Remove and restore a food"),
        p(
          "Choose **Remove from catalogue**, then **Confirm removal**. Past diary entries keep showing it. A recipe or saved meal that uses it can’t be logged until you restore the food. Removed foods are listed under **Removed foods** at the bottom of the list; tap **Restore** to bring one back.",
        ),
      ],
    },
    {
      id: "new-food",
      heading: "8. Add your own food",
      blocks: [
        p(
          "Tap **New → Ingredient**, or **Add a new food** while logging. Fill in:",
        ),
        list(
          "**Food name** (Burmese) and an optional **English name**.",
          "**Preparation**: **Raw**, **Cooked** or **Packaged**. Values differ a lot between raw and cooked, so match what you weigh.",
          "**Reference amount**: the amount the values describe, such as 100 g or 1 serving, exactly as printed on the label.",
          "**Calories (kcal)** and **Protein (g)** for that amount. Leave a value blank if you don’t know it; enter 0 only when it really is zero.",
          "**Source**: **Product label**, **Personal estimate** or **Food composition database**. **Source details** can hold a note or link.",
        ),
        h3("Three ways to fill in the values"),
        list(
          "**From the label**: type the values printed on the packet.",
          "**USDA search**: set **Source** to **Food composition database**, search USDA FoodData Central, and pick a match to copy its values. This needs internet.",
          "**Fill with AI**: type the food name and tap **Fill with AI**. Gemini estimates the values. Review and edit them before saving. See [AI features](#ai).",
        ),
        h3("Household measurements"),
        p(
          "Grams, kilograms, milliliters and liters convert automatically. To log in cups, spoons, pieces, slices, bottles or servings, open **Household measurements**, tap **Add conversion**, choose a **Household unit** and enter the **Amount equivalent to 1** of it. For example, 1 cup of cooked rice = 158 g. If you know the density, **Grams per milliliter** lets the food convert between weight and volume.",
        ),
        note(
          "If you change the reference unit or amount of a food, SarHmat asks you to **Convert values** in proportion or **Enter new label values**, so the numbers stay correct.",
        ),
      ],
    },
    {
      id: "recipes",
      heading: "9. Home recipes",
      blocks: [
        p(
          "A recipe works out nutrition for a dish you cook from its ingredients. After you save it, you can log it like any food.",
        ),
        steps(
          "Tap **New → Recipe**.",
          "Enter the **Name (Burmese)** and, if you like, the **English name**.",
          "Under **Ingredients**, tap **Add ingredient** for each one and enter how much you used. Include cooking oil and sauces. If you weighed an ingredient raw, choose its raw version.",
          "Under **Recipe yield**, choose how to **Measure yield by**: **Cooked weight**, giving the **Total cooked weight (g)** of the finished pot, or **Equal servings**, giving the **Total number of servings**.",
          "Tap **Save**. The recipe appears in **Foods → Recipes**.",
        ),
        p(
          "To log a recipe, search for it under **Log food**. With cooked weight, log the grams on your plate; with servings, log a number of servings. A recipe holds up to 30 ingredients.",
        ),
        h3("Estimate a recipe with AI"),
        steps(
          "Tap **New → AI from text**.",
          "In **Full recipe**, paste or type the recipe: every ingredient with its amount, including oil and sauces, how you cooked it, and the finished weight or volume if you know it. Mention any oil you drained.",
          "Tap **Generate food item** and check the estimate in **Review food estimate**.",
          "Edit anything that looks wrong and save. The new food appears in **Foods → Recipes**.",
        ),
        tip(
          "When a recipe shows **An ingredient or its portion is unavailable**, one of its ingredients was removed or can no longer convert the amount. Open the recipe and pick a replacement.",
        ),
      ],
    },
    {
      id: "saved-meals",
      heading: "10. Saved meals",
      blocks: [
        p(
          "A saved meal is a set of foods you often eat together, such as your usual breakfast, logged in one tap.",
        ),
        steps(
          "Tap **New → Saved meal**.",
          "Give it a **Name**, then tap **Add food** for each item and set its amount (up to 30 items).",
          "Tap **Save**. It appears in **Foods → Meals**.",
        ),
        p(
          "To use it, tap **Log meal** on **Today** or **History**. Each item is logged as a separate entry that you can edit or delete on its own. To change or delete a saved meal, tap it in **Foods → Meals**. Deleting a saved meal never removes entries already in your diary.",
        ),
      ],
    },
    {
      id: "history",
      heading: "11. History and trends",
      blocks: [
        p(
          "**History** shows any earlier day. Use **Previous day** and **Next day**, or tap the date to pick one from the calendar. You can add, edit and delete entries on past days just as on **Today**.",
        ),
        h3("Nutrition trends"),
        list(
          "Switch between **7 days** and **30 days** ending on the selected date.",
          "**Average daily protein** and **Average daily calories** count only logged days with complete values for that nutrient.",
          "**Protein goal streak** counts the days in a row, up to the selected date, on which you reached your protein goal.",
          "The **Daily intake chart** shows a bar for each day with your goal as a line. Switch the chart between protein and calories. Tap a bar to open that day.",
        ),
        p(
          "A day marked **No entries** has nothing logged. **Incomplete nutrient data** means at least one entry that day has a blank value.",
        ),
      ],
    },
    {
      id: "menu",
      heading: "12. Weekly menu",
      blocks: [
        p(
          "**Menu** plans meals ahead, one week (Monday to Sunday) at a time. Use **Previous week**, **Next week** and **This week** to move around. On a phone, a day strip shows one day at a time. On a wider screen, the whole week appears in columns.",
        ),
        p(
          "The first time you open it, SarHmat saves your device’s time zone as the **Planning time zone**. You can change it in **Settings → Menu settings**.",
        ),
        h3("Plan a meal"),
        steps(
          "Tap an empty slot (**Open**) or a planned one.",
          "Under **What to plan**, choose a **Dish name** (any text), a **Saved meal**, or a **Recipe** with an amount.",
          "If the meal already has items, choose **Add to this meal** or **Replace the whole meal**.",
          "Tap **Save**.",
        ),
        p(
          "A meal holds up to four items. In the slot editor you can also **Remove** one item, **Clear slot**, or **Swap with** another meal in the same week.",
        ),
        h3("Totals"),
        p(
          "Each day shows a **Planned day total** compared with your daily goal, and the week shows a **Planned week total** compared with your weekly goal. Typed-in dish names have no nutrition values, so the totals say how many items are left out, for example “2 without nutrition”.",
        ),
        h3("From plan to diary"),
        p(
          "When a slot has one item, tap **Log this meal**. The diary editor opens with the food filled in, ready to check and save. For a slot with several items, open it and log each item.",
        ),
        h3("Options"),
        list(
          "**Hide breakfast slots** in **Settings → Menu settings** hides breakfast in the menu and, when it’s empty, on **Today**, and makes **Lunch** the default meal when you log.",
          "Editing the menu needs internet. On your own device, a week you opened before is still viewable offline.",
          "If the menu changes on another device or from a chat app while you’re editing, SarHmat asks you to close the editor and review the latest week first.",
        ),
      ],
    },
    {
      id: "ai",
      heading: "13. AI features",
      blocks: [
        p(
          "AI can estimate a food’s values from its name (**Fill with AI**) or a dish’s values from recipe text (**AI from text**). It uses Google Gemini. AI is optional: you can always enter values yourself, including offline.",
        ),
        h3("Turn AI on"),
        p("Open **Settings → AI features** and choose one option:"),
        list(
          "**Your own Gemini API key**: tap **Get a free key from Google AI Studio**, copy the key, paste it into **Gemini API key**, and tap **Save key**. The key is encrypted and can’t be viewed again; SarHmat shows only its last four characters. Use **Replace key** or **Remove Gemini key** to change it.",
          "**Access PIN (6 digits)**: if the person who runs SarHmat gave you a PIN, enter it and tap **Connect**. A PIN allows up to 100 AI requests a day. The count resets at 00:00 UTC (6:30 a.m. Myanmar time). After 5 wrong tries, PIN entry is locked for 15 minutes.",
        ),
        p(
          "When you have both, your own key is used first. The status at the top tells you which one is active, or **AI is off**.",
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
      heading: "14. Use your menu from ChatGPT or Claude",
      blocks: [
        p(
          "You can connect your weekly menu to ChatGPT or Claude and ask the chat to read or plan your week, for example “Plan next week’s dinners using my saved recipes”.",
        ),
        steps(
          "In ChatGPT or Claude, open the connector settings and add a custom connector with this address: **{origin}/mcp**",
          "The chat opens a SarHmat sign-in page. Sign in with your SarHmat account.",
          "Check the account email and the permissions requested: **Read weekly menus**, **Read saved meals and recipes** and, where available, **Change weekly menus**.",
          "Choose **Allow access**, or **Allow read access only** if the chat should only look.",
        ),
        p(
          "The chat sees only your weekly menus and the names and portions of your saved meals and recipes. It never sees your diary entries, goals or AI key.",
        ),
        p(
          "To disconnect, open **Settings → Menu settings → Connected apps** and tap **Disconnect ChatGPT** or **Disconnect Claude**. To grant more access later, connect again from the chat.",
        ),
        tip(
          "If the sign-in page says the connection request is unavailable, it expired. Start again from the chat.",
        ),
      ],
    },
    {
      id: "calculations",
      heading: "15. How nutrition is calculated",
      blocks: [
        p("Every entry is calculated with one formula:"),
        p(
          "**Nutrition value on the label × (serving amount converted to the label unit ÷ label reference amount)**",
        ),
        p(
          "For example, if a label says 130 kcal per 100 g and you eat 1 cup that you have set as 158 g: 130 × (158 ÷ 100) = 205.4 kcal.",
        ),
        list(
          "Each nutrient is calculated separately and stored to three decimal places.",
          "Unknown values stay unknown. They are left out of totals, never counted as zero.",
          "Each entry keeps the values and conversion it was logged with, so correcting a food later never changes past days.",
        ),
        h3("Calculations and units"),
        p(
          "Open **Settings → Calculations and units** to see how any food is worked out. Open **Choose a food to try the calculator**, pick a food and enter an amount to see the result worked out. Here you can also **View source** for the food’s reference data, check its **Data revision**, and **Edit nutrition values and measurements**.",
        ),
        h3("Decimal display"),
        p(
          "Under **Decimal display**, set **Calorie decimal places** and **Protein decimal places** to 0, 1 or 2. This changes only how numbers are shown, not the stored values.",
        ),
      ],
    },
    {
      id: "offline",
      heading: "16. Offline use and syncing",
      blocks: [
        h3("Own device or shared device"),
        list(
          "**Own device**: if you ticked “This is my own device” when signing in, your diary is kept on the device. You can open the app, log, edit and browse history without internet, and changes upload when you reconnect.",
          "**Shared device**: nothing is kept after you sign out. The diary needs internet. To switch, sign out and sign in again with the box ticked.",
        ),
        p(
          "**Settings → Use without internet** shows whether **The app opens without internet** and whether **Your diary is available without internet** on this device. Go online once after signing in to finish preparing it.",
        ),
        h3("When a change isn’t saved"),
        p(
          "If the server rejects a change, the status shows **Not saved yet**. Choose **Try again**, **Edit unsaved entry** to fix it, or **Dismiss** to drop it. If you edited the same item on another device, SarHmat says **This item was changed somewhere else**: dismiss your edit, look at the latest version, then edit again.",
        ),
        h3("Updates"),
        p(
          "When a new version is ready, SarHmat shows **A new version of SarHmat is ready** with **Update now**. Save or cancel any open entry first; the update also waits for your changes to sync. If another window updated first, reload when asked.",
        ),
        note(
          "Before signing out, wait for **All changes saved**. On a shared device, anything not yet uploaded would be lost.",
        ),
      ],
    },
    {
      id: "account",
      heading: "17. Your data and account",
      blocks: [
        p("Everything is under **Settings → Account**."),
        list(
          "**Export JSON** or **Export CSV**: download a copy of all your data. JSON is complete; CSV opens in a spreadsheet.",
          "**Reset password**: sends a reset link to your email. Not shown for accounts that sign in with Google.",
          "**Sign out**: available once all changes are saved.",
          "**Delete account**: permanently erases your account, diary, foods, plans, AI key and app connections. Export a copy first if you want one, then enter your password and tap **Permanently delete account**. With a Google account, tap **Confirm with Google and delete** and choose the same Google account.",
        ),
        p(
          "Your diary is private to your account. See the [Privacy Policy](/privacy) for what is stored, who processes it and for how long, and the [Terms of Use](/terms).",
        ),
      ],
    },
    {
      id: "faq",
      heading: "18. Troubleshooting",
      blocks: [
        h3("“This unit can't be converted”"),
        p(
          "The food has no conversion for that unit. Pick a unit it supports, or add one under **Household measurements** in the food’s editor.",
        ),
        h3("My totals look too low"),
        p(
          "If you see **Totals exclude unknown nutrient values.**, a food has a blank calories or protein value. Fill it in from the label or with AI.",
        ),
        h3("The AI buttons are greyed out"),
        p(
          "AI needs internet and either a Gemini key or an access PIN. See [AI features](#ai).",
        ),
        h3("I can’t edit the menu"),
        p("Menu editing needs internet. Connect and try again."),
        h3("“This device needs internet to show your diary”"),
        p(
          "You signed in as a shared device. Sign out and sign in again with **This is my own device** ticked.",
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
  updated: "နောက်ဆုံးပြင်ဆင်သည့်ရက် ၂၀၂၆ ဒီဇင်ဘာ ၅",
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
          "အီးမေးလ်လိပ်စာနဲ့ အနည်းဆုံး ၆ လုံးပါတဲ့ စကားဝှက် ထည့်ပါ။ ရိုက်ထားတာ မှန်မမှန် စစ်ချင်ရင် **ရိုက်ထားတဲ့ စာလုံးတွေ ပြမယ်** ကို နှိပ်ပါ။ စကားဝှက် မသုံးချင်ရင် နောက်အဆင့်က စက်ရွေးချယ်မှုကို အရင်လုပ်ပြီး **Google နဲ့ ဆက်သွားမယ်** ကို နှိပ်ကာ Google အကောင့် ရွေးပါ။",
          "ဒီစက်က ကိုယ်ပိုင်စက် ဟုတ်မဟုတ် ဆုံးဖြတ်ပါ။ သင်တစ်ယောက်တည်း သုံးတဲ့ ဖုန်း သို့မဟုတ် ကွန်ပျူတာ ဖြစ်မှသာ **ကိုယ်ပိုင်စက်ပါ။ အင်တာနက်မရှိလည်း သုံးနိုင်အောင် မှတ်တမ်းကို ဒီမှာ သိမ်းထားမယ်။** ကို အမှန်ခြစ်ပါ။",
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
          "စားမှတ်ကို မြန်မာ နဲ့ English နှစ်မျိုးလုံးဖြင့် သုံးနိုင်ပါတယ်။ အကောင့်ဝင်တဲ့ စာမျက်နှာ၊ ဒီလမ်းညွှန်ရဲ့ အပေါ်ဆုံး သို့မဟုတ် **ဆက်တင် → အသုံးပြုပုံ → ဘာသာစကား** မှာ ကမ္ဘာလုံး ပုံသင်္ကေတနဲ့ ပြောင်းနိုင်ပါတယ်။ အကောင့်ဝင်ထားရင် ရွေးထားတဲ့ ဘာသာစကားကို အကောင့်မှာ သိမ်းထားလို့ တခြားစက်တွေမှာလည်း အတူတူ ဖြစ်နေပါမယ်။",
        ),
        h3("မီနူး တစ်ခုချင်း"),
        p("ဖုန်းမှာ မျက်နှာပြင်အောက်ခြေ၊ မျက်နှာပြင်ကျယ်ရင် ဘေးဘက်မှာ မီနူး ငါးခု ရှိပါတယ် -"),
        list(
          "**ယနေ့** - ဒီနေ့ မှတ်တမ်း၊ စုစုပေါင်းနဲ့ ပန်းတိုင်ဆီ ရောက်နေတဲ့ အခြေအနေ။",
          "**အစားအစာ** - ကိုယ်ပိုင် ပါဝင်ပစ္စည်း၊ ချက်နည်းနဲ့ သိမ်းထားတဲ့ အတွဲများ။",
          "**မှတ်တမ်း** - အရင်ရက်များနဲ့ ၇ ရက်၊ ၃၀ ရက် အနှစ်ချုပ်။",
          "**စားစဉ်** - တစ်ပတ်စာ စားစဉ် စီစဉ်ချက်။",
          "**ဆက်တင်** - ပန်းတိုင်၊ ဘာသာစကား၊ AI၊ အင်တာနက်မရှိဘဲ သုံးခြင်းနဲ့ အကောင့်။",
        ),
      ],
    },
    {
      id: "install",
      heading: "၂။ စက်ပေါ်မှာ အက်ပ်အဖြစ် ထည့်သွင်းခြင်း",
      blocks: [
        p(
          "စားမှတ်ကို browser ထဲမှာ သုံးနိုင်ပေမယ့် ထည့်သွင်းထားရင် ပင်မမျက်နှာပြင် သို့မဟုတ် Dock မှာ အိုင်ကွန်ပေါ်လာပြီး ပုံမှန်အက်ပ်လို မျက်နှာပြင်အပြည့် ဖွင့်နိုင်ပါတယ်။ အကောင့်ဝင်တဲ့ စာမျက်နှာ သို့မဟုတ် **ဆက်တင် → အင်တာနက်မရှိဘဲ သုံးခြင်း** မှာ **အက်ပ် ထည့်သွင်းမယ်** ကို နှိပ်ရင် သင့်စက်နဲ့ ကိုက်ညီတဲ့ အဆင့်တွေကို ပြပါမယ်။",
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
      id: "goals",
      heading: "၃။ နေ့စဉ် ပန်းတိုင် သတ်မှတ်ခြင်း",
      blocks: [
        p(
          "**ယနေ့** ကို ပထမဆုံး ဖွင့်တဲ့အခါ **သင့်နေ့စဉ် ပန်းတိုင် သတ်မှတ်ပါ** လို့ မေးပါမယ်။ အဲဒီမှာ တန်းထည့်နိုင်သလို **နောက်မှ** ကို နှိပ်ပြီး နောက်မှလည်း ထည့်နိုင်ပါတယ်။",
        ),
        steps(
          "**ဆက်တင်** ကို ဖွင့်ပြီး **နေ့စဉ် ပန်းတိုင်** ကို ရှာပါ။",
          "**စသတ်မှတ်မယ့် နေ့** ကို ရွေးပါ။ ပန်းတိုင်အသစ် မသိမ်းမချင်း အဲဒီနေ့ကစပြီး သက်ရောက်ပါတယ်။ အရင်ရက်တွေက အဲဒီတုန်းက ပန်းတိုင်အတိုင်း ရှိနေပါမယ်။",
          "**တစ်နေ့ ပရိုတင်း (g)** နဲ့ လိုချင်ရင် **တစ်နေ့ ကယ်လိုရီ (kcal)** ကို ထည့်ပါ။ ပန်းတိုင် မထားချင်ရင် ကွက်လပ် ထားခဲ့ပါ။",
          "**ပန်းတိုင် သိမ်းမယ်** ကို နှိပ်ပါ။",
        ),
        tip(
          "ပန်းတိုင် ပြောင်းလိုက်လို့ အရင်မှတ်တမ်းတွေ မပြောင်းပါဘူး။ မှတ်တမ်းနဲ့ စားစဉ်မှာ ရက်တိုင်းကို အဲဒီရက်မှာ သက်ရောက်ခဲ့တဲ့ ပန်းတိုင်နဲ့ နှိုင်းယှဉ်ပါတယ်။",
        ),
      ],
    },
    {
      id: "today",
      heading: "၄။ ယနေ့ စာမျက်နှာ",
      blocks: [
        p(
          "**ယနေ့** မှာ ရက်စွဲ၊ ပရိုတင်း ပန်းတိုင်ဆီ ရောက်နေတဲ့ အခြေအနေ (ဥပမာ “ပန်းတိုင်ရောက်ဖို့ 28 g လိုသေးတယ်” သို့မဟုတ် “ပရိုတင်း ပန်းတိုင် ပြည့်ပြီ”)၊ **စားထားတဲ့ ကယ်လိုရီ** နဲ့ **မနက်စာ**၊ **နေ့လယ်စာ**၊ **ညစာ**၊ **သရေစာ** လေးခုကို ပြပါတယ်။ အချိန်တိုင်းအောက်မှာ မှတ်ထားတဲ့ အစားအစာတွေကို ကယ်လိုရီ၊ ပရိုတင်းနဲ့အတူ ပြပါတယ်။",
        ),
        p("အပေါ်ဘက်က ခလုတ်များ -"),
        list(
          "**စားထားတာ ထည့်မယ်** - အစားအစာ တစ်ခုကို အချိန်တစ်ခုထဲ ထည့်ရန်။",
          "**မှတ်တမ်း ထည့်မယ်** - သိမ်းထားတဲ့ အတွဲကို တစ်ချက်တည်းနဲ့ ထည့်ရန်။ အတွဲ တစ်ခု သိမ်းထားမှ ပေါ်ပါမယ်။",
          "**အသစ်** - ပါဝင်ပစ္စည်း၊ ချက်နည်း၊ ချက်နည်းစာသားမှ AI ခန့်မှန်းချက် သို့မဟုတ် အတွဲအသစ် ဖန်တီးရန်။",
        ),
        h3("ခေါင်းစဉ်အောက်က အခြေအနေပြစာ"),
        list(
          "**အားလုံး သိမ်းပြီး** - အားလုံး server ပေါ် ရောက်ပြီ။",
          "**သိမ်းနေပါတယ်…** သို့မဟုတ် **ဒီစက်မှာ သိမ်းပြီး · အင်တာနက်ရရင် တင်ပါမယ်** - တင်ဖို့ စောင့်နေတဲ့ ပြင်ဆင်ချက် ရှိတယ်။",
          "**အော့ဖ်လိုင်း · ဒီစက်မှာ သိမ်းထားတာကို ပြနေပါတယ်** - အင်တာနက် မရှိပေမယ့် ဆက်မှတ်လို့ ရပါတယ်။",
          "**မသိမ်းရသေးပါ** - ပြင်ဆင်ချက် တစ်ခု လက်မခံခဲ့ပါ။ [အင်တာနက်မရှိဘဲ သုံးခြင်းနှင့် sync](#offline) ကို ကြည့်ပါ။",
        ),
        note(
          "စုစုပေါင်းအောက်မှာ **မသိတဲ့ အာဟာရတန်ဖိုးတွေကို စုစုပေါင်းမှာ ချန်ထားပါတယ်။** လို့ ပေါ်ရင် အစားအစာ တစ်ခုခုမှာ တန်ဖိုး ကွက်လပ် ဖြစ်နေတာပါ။ ကွက်လပ်ဆိုတာ “မသိ” ဖြစ်ပြီး သုညနဲ့ မတူပါ။ အစားအစာကို ပြင်ပြီး ဖြည့်ပေးပါ။",
        ),
      ],
    },
    {
      id: "log-food",
      heading: "၅။ စားထားတာ မှတ်ခြင်း",
      blocks: [
        steps(
          "**ယနေ့** သို့မဟုတ် **မှတ်တမ်း** မှာ **စားထားတာ ထည့်မယ်** ကို နှိပ်ပါ။ သို့မဟုတ် အချိန်တစ်ခုအောက်က **နေ့လယ်စာ ထည့်မယ်** လိုမျိုး ခလုတ်ကို နှိပ်ပါ။",
          "**အစားအစာ ရှာမယ်** မှာ “ထမင်း”၊ “peanut butter” လိုမျိုး ရှာပါ။ မကြာခင်က ထည့်ခဲ့တာတွေကို **မကြာခင်က ထည့်ခဲ့တာများ** အောက်မှာ တွေ့ပါမယ်။",
          "အစားအစာကို ရွေးပါ။ မတွေ့ရင် **အစားအစာ အသစ် ထည့်မယ်** ကို ရွေးပါ ([ကိုယ်ပိုင် အစားအစာ ထည့်ခြင်း](#new-food) ကို ကြည့်ပါ)။",
          "**ပမာဏ** ထည့်ပြီး **ယူနစ်** ရွေးပါ။ ဒဿမ၊ အပိုင်းကိန်း၊ မြန်မာ သို့မဟုတ် အင်္ဂလိပ် ဂဏန်း ကြိုက်တာ သုံးနိုင်ပါတယ် - ၀.၅၊ ½၊ ၁၀၀၊ 1 1/2 အားလုံး ရပါတယ်။",
          "**အစားအစာ အချိန်** နဲ့ ကယ်လိုရီ၊ ပရိုတင်း ကြိုတင်ပြချက်ကို စစ်ပြီး **မှတ်တမ်း သိမ်းမယ်** ကို နှိပ်ပါ။",
        ),
        p(
          "“နေ့လယ်စာ မှာ ထမင်း ထည့်ပြီး” လိုမျိုး အတည်ပြုစာ ပေါ်လာပြီး ၆ စက္ကန့်အတွင်း **ပြန်ယူမယ်** ခလုတ် ပါပါမယ်။",
        ),
        h3("အရင်အတိုင်း ထပ်ထည့်ခြင်း"),
        p(
          "အချိန်တစ်ခု အလွတ်ဖြစ်နေရင် နောက်ဆုံး ရက် ၃၀ အတွင်း အဲဒီအချိန်အတွက် နောက်ဆုံးမှတ်ခဲ့တဲ့ ရက်ကအတိုင်း ကူးထည့်ဖို့ **မနေ့ကအတိုင်း ထပ်ထည့်မယ် (3)** လိုမျိုး ခလုတ်ကို ပြပါတယ်။ တစ်ချက်နှိပ်ရုံနဲ့ အားလုံး ထည့်ပြီးပါပြီ။ ကူးထည့်တဲ့အခါ အစားအစာရဲ့ လက်ရှိတန်ဖိုးကို သုံးလို့ အညွှန်း ပြင်ထားတာရှိရင် အလိုအလျောက် ပါလာပါမယ်။",
        ),
        h3("သိမ်းထားတဲ့ အတွဲ ထည့်ခြင်း"),
        p(
          "**မှတ်တမ်း ထည့်မယ်** ကို နှိပ်ပြီး အတွဲကို ရွေးပါ။ ဘယ်အချိန်ထဲ ထည့်မလဲ ရွေးကာ လိုအပ်ရင် ပမာဏ ပြင်ပြီး သိမ်းပါ။ ကြည့်နေတဲ့ ရက်ထဲကို အစားအစာအားလုံး တစ်ပြိုင်နက် ထည့်ပါမယ်။ [သိမ်းထားတဲ့ အတွဲများ](#saved-meals) ကို ကြည့်ပါ။",
        ),
        h3("တခြားရက်အတွက် မှတ်ခြင်း"),
        p(
          "**မှတ်တမ်း** ကို ဖွင့်ပြီး ရက်စွဲရွေးကာ အဲဒီမှာ **စားထားတာ ထည့်မယ်** ကို နှိပ်ပါ။ အဲဒီရက်ထဲ ရောက်သွားပါမယ်။",
        ),
        tip(
          "ထည့်လက်စမှာ **တွက်နည်းနှင့် ယူနစ်များ ကြည့်မယ်** လိုမျိုး တခြားနေရာ သွားကြည့်ရင် **မှတ်တမ်း ဆက်ထည့်မယ်** ခလုတ်နဲ့ ထားခဲ့တဲ့အတိုင်း ပြန်ဆက်နိုင်ပါတယ်။",
        ),
      ],
    },
    {
      id: "edit-entries",
      heading: "၆။ ပြင်ခြင်း၊ ဖျက်ခြင်းနှင့် ပြန်ယူခြင်း",
      blocks: [
        steps(
          "အချိန်တစ်ခုထဲက မှတ်တမ်းကို နှိပ်ပြီး **စားထားတာ ပြင်မယ်** ကို ဖွင့်ပါ။",
          "ပမာဏ၊ ယူနစ်၊ အချိန် သို့မဟုတ် အစားအစာ (**ပြန်ရွေးမယ်**) ကို ပြင်ပြီး **မှတ်တမ်း သိမ်းမယ်** ကို နှိပ်ပါ။",
          "ဖယ်ချင်ရင် **ဖျက်မယ်** နဲ့ **အတည်ပြု ဖျက်မယ်** ကို နှိပ်ပါ။",
        ),
        p(
          "ထည့်တာ၊ ပြင်တာ၊ ဖျက်တာ အားလုံးမှာ ၆ စက္ကန့်အတွင်း **ပြန်ယူမယ်** ကို နှိပ်ပြီး အရင်အတိုင်း ပြန်ထားနိုင်ပါတယ်။",
        ),
        h3("မှတ်ခဲ့ပြီးသားတွေ မပြောင်းပါ"),
        p(
          "မှတ်တမ်းတိုင်းက မှတ်ခဲ့တုန်းက အာဟာရတန်ဖိုးကို သိမ်းထားပါတယ်။ နောက်မှ အစားအစာကို ပြင်လိုက်ရင်လည်း အရင်ရက်တွေ မပြောင်းပါဘူး။ မှတ်တမ်းကို ဖွင့်တဲ့အခါ **အရင်** နဲ့ **လက်ရှိ** တန်ဖိုး နှစ်ခုလုံး ပြပြီး **လက်ရှိတန်ဖိုး သုံးမယ်** ကို နှိပ်ရင် နောက်ဆုံးအညွှန်းနဲ့ ပြန်တွက်ပေးပါတယ်။",
        ),
      ],
    },
    {
      id: "foods",
      heading: "၇။ အစားအစာ စာရင်း",
      blocks: [
        p(
          "**အစားအစာ** မှာ မှတ်လို့ရတဲ့ အရာအားလုံးကို **ပါဝင်ပစ္စည်းများ**၊ **ချက်နည်းများ** နဲ့ **အစားအစာအတွဲများ** ဆိုပြီး သုံးပိုင်း ခွဲထားပါတယ်။ စာရင်းထဲ ရှာနိုင်ပြီး **စီစဉ်ပုံ** မှာ **A–Z** သို့မဟုတ် **နောက်ဆုံး သုံးထားတာ** ကို ရွေးနိုင်ပါတယ်။",
        ),
        p(
          "စားမှတ်မှာ USDA FoodData Central ရဲ့ တန်ဖိုးတွေကို အခြေခံထားတဲ့ အစားအစာ အချို့ ပါပြီးသားပါ။ ကိုယ့်ပမာဏ၊ ကိုယ့်တံဆိပ်နဲ့ ကိုက်အောင် ကြိုက်သလို ပြင်နိုင်ပါတယ်။",
        ),
        h3("အစားအစာ ပြင်ခြင်း"),
        steps(
          "အစားအစာကို နှိပ်ပြီး အသေးစိတ် ကြည့်ကာ **အစားအစာ ပြင်မယ်** ကို ရွေးပါ။",
          "အမည်၊ တန်ဖိုး သို့မဟုတ် အိမ်သုံး အတိုင်းအတာကို ပြင်ပြီး **သိမ်းမယ်** ကို နှိပ်ပါ။",
          "ပါပြီးသား အစားအစာကို ပြင်ထားရင် **မူလအတိုင်း ပြန်ထားမယ်** နဲ့ နောင်မှတ်တမ်းတွေအတွက် မူလတန်ဖိုး ပြန်သုံးနိုင်ပါတယ်။",
        ),
        h3("ဖယ်ခြင်းနှင့် ပြန်ထည့်ခြင်း"),
        p(
          "**စာရင်းထဲက ဖယ်မယ်** နဲ့ **အတည်ပြု ဖယ်မယ်** ကို နှိပ်ပါ။ အရင်မှတ်တမ်းတွေမှာ ဆက်ပြနေပါမယ်။ အဲဒီအစားအစာ ပါတဲ့ ချက်နည်း သို့မဟုတ် အတွဲကိုတော့ ပြန်မထည့်မချင်း မှတ်လို့ မရပါ။ ဖယ်ထားတာတွေကို စာရင်းအောက်ဆုံးက **ဖယ်ထားသော အစားအစာ** မှာ တွေ့ပြီး **ပြန်ထည့်မယ်** နဲ့ ပြန်ယူနိုင်ပါတယ်။",
        ),
      ],
    },
    {
      id: "new-food",
      heading: "၈။ ကိုယ်ပိုင် အစားအစာ ထည့်ခြင်း",
      blocks: [
        p(
          "**အသစ် → ပါဝင်ပစ္စည်း** ကို နှိပ်ပါ။ သို့မဟုတ် မှတ်နေရင်း **အစားအစာ အသစ် ထည့်မယ်** ကို ရွေးပါ။ ဖြည့်ရမှာတွေ -",
        ),
        list(
          "**အစားအစာ အမည်** (မြန်မာ) နဲ့ လိုချင်ရင် **အင်္ဂလိပ် အမည်**။",
          "**အခြေအနေ** - **အစိမ်း**၊ **ချက်ပြီး** သို့မဟုတ် **အသင့်ထုပ်ပိုး**။ အစိမ်းနဲ့ ချက်ပြီး တန်ဖိုး အများကြီး ကွာလို့ ချိန်တဲ့ပုံစံနဲ့ ကိုက်အောင် ရွေးပါ။",
          "**အခြေခံပမာဏ** - တန်ဖိုးတွေ ဘယ်ပမာဏအတွက်လဲ။ အညွှန်းမှာ ရေးထားတဲ့အတိုင်း 100 g သို့မဟုတ် တစ်ပွဲစာ စသဖြင့်။",
          "အဲဒီပမာဏအတွက် **ကယ်လိုရီ (kcal)** နဲ့ **ပရိုတင်း (g)**။ မသိရင် ကွက်လပ်ထားပါ။ တကယ် သုည ဖြစ်မှသာ 0 ထည့်ပါ။",
          "**အချက်အလက် ရင်းမြစ်** - **ထုတ်ကုန်အညွှန်း**၊ **ကိုယ်တိုင် ခန့်မှန်းချက်** သို့မဟုတ် **အစားအစာ အာဟာရဇယား**။ **ရင်းမြစ် အသေးစိတ်** မှာ မှတ်ချက် သို့မဟုတ် လင့်ခ် ထည့်နိုင်ပါတယ်။",
        ),
        h3("တန်ဖိုး ဖြည့်နည်း သုံးမျိုး"),
        list(
          "**အညွှန်းကနေ** - ထုပ်ပိုးမှာ ရေးထားတဲ့ တန်ဖိုးကို ရိုက်ထည့်ပါ။",
          "**USDA မှာ ရှာခြင်း** - **အချက်အလက် ရင်းမြစ်** ကို **အစားအစာ အာဟာရဇယား** ရွေးပြီး USDA FoodData Central မှာ ရှာကာ ကိုက်တာကို ရွေးရင် တန်ဖိုးတွေ ကူးထည့်ပေးပါတယ်။ အင်တာနက် လိုပါတယ်။",
          "**AI နဲ့ ဖြည့်မယ်** - အစားအစာ အမည် ရိုက်ပြီး **AI နဲ့ ဖြည့်မယ်** ကို နှိပ်ပါ။ Gemini က ခန့်မှန်းပေးပါမယ်။ မသိမ်းခင် စစ်ပြီး ပြင်ပါ။ [AI အကူအညီ](#ai) ကို ကြည့်ပါ။",
        ),
        h3("အိမ်သုံး အတိုင်းအတာ"),
        p(
          "ဂရမ်၊ ကီလိုဂရမ်၊ မီလီလီတာ၊ လီတာ တို့ကို အလိုအလျောက် ပြောင်းတွက်ပါတယ်။ ခွက်၊ ဇွန်း၊ ခု၊ ချပ်၊ ဘူး၊ တစ်ပွဲစာ နဲ့ မှတ်ချင်ရင် **အိမ်သုံး အတိုင်းအတာ** ကို ဖွင့်၊ **အချိုး ထည့်မယ်** ကို နှိပ်ပြီး **အိမ်သုံးယူနစ်** ရွေးကာ အဲဒီယူနစ် 1 နဲ့ ညီမျှတဲ့ ပမာဏ ထည့်ပါ။ ဥပမာ ထမင်း (ချက်ပြီး) ၁ ခွက် = 158 g။ သိပ်သည်းဆ သိရင် **1 ml နဲ့ ညီမျှတဲ့ ဂရမ်** ထည့်ပြီး အလေးချိန်နဲ့ ထုထည်ကြား ပြောင်းတွက်နိုင်ပါတယ်။",
        ),
        note(
          "အစားအစာရဲ့ အခြေခံယူနစ် သို့မဟုတ် ပမာဏကို ပြောင်းရင် တန်ဖိုးတွေ မှန်နေအောင် **အချိုးနဲ့ ပြောင်းတွက်မယ်** သို့မဟုတ် **အညွှန်းအသစ်ရဲ့ တန်ဖိုး ထည့်မယ်** ကို ရွေးခိုင်းပါမယ်။",
        ),
      ],
    },
    {
      id: "recipes",
      heading: "၉။ အိမ်ချက်နည်းများ",
      blocks: [
        p(
          "ချက်နည်းက ကိုယ်တိုင်ချက်တဲ့ ဟင်းရဲ့ အာဟာရကို ပါဝင်ပစ္စည်းတွေကနေ တွက်ပေးပါတယ်။ သိမ်းပြီးရင် ပုံမှန် အစားအစာလိုပဲ မှတ်နိုင်ပါတယ်။",
        ),
        steps(
          "**အသစ် → အိမ်ချက်နည်း** ကို နှိပ်ပါ။",
          "**အမည် (မြန်မာ)** နဲ့ လိုချင်ရင် **အင်္ဂလိပ် အမည်** ထည့်ပါ။",
          "**ပါဝင်ပစ္စည်းများ** အောက်မှာ တစ်ခုချင်းစီအတွက် **ပါဝင်ပစ္စည်း ထည့်မယ်** ကို နှိပ်ပြီး သုံးခဲ့တဲ့ ပမာဏ ထည့်ပါ။ ဆီ၊ ဆော့စ် တွေလည်း ထည့်ပါ။ အစိမ်းကို ချိန်ထားရင် အစိမ်းအမျိုးအစားကို ရွေးပါ။",
          "**ချက်ပြီး ရရှိတဲ့ ပမာဏ** အောက်က **တွက်မယ့်ပုံစံ** မှာ **ချက်ပြီး အလေးချိန်** (တစ်အိုးလုံးရဲ့ **ချက်ပြီး စုစုပေါင်း အလေးချိန် (g)**) သို့မဟုတ် **ညီမျှတဲ့ အပိုင်းများ** (**စုစုပေါင်း အပိုင်း အရေအတွက်**) ကို ရွေးပါ။",
          "**သိမ်းမယ်** ကို နှိပ်ပါ။ **အစားအစာ → ချက်နည်းများ** မှာ ပေါ်လာပါမယ်။",
        ),
        p(
          "ချက်နည်းကို မှတ်ချင်ရင် **စားထားတာ ထည့်မယ်** မှာ ရှာပါ။ ချက်ပြီး အလေးချိန်နဲ့ဆိုရင် ပန်းကန်ထဲက ဂရမ်ကို၊ အပိုင်းနဲ့ဆိုရင် အပိုင်း အရေအတွက်ကို ထည့်ပါ။ ချက်နည်း တစ်ခုမှာ ပါဝင်ပစ္စည်း ၃၀ အထိ ထည့်နိုင်ပါတယ်။",
        ),
        h3("ချက်နည်းကို AI ဖြင့် ခန့်မှန်းခြင်း"),
        steps(
          "**အသစ် → စာသားမှ AI ဖြင့် ခန့်မှန်းမယ်** ကို နှိပ်ပါ။",
          "**ချက်နည်းအပြည့်အစုံ** မှာ ချက်နည်းကို ကူးထည့် သို့မဟုတ် ရိုက်ထည့်ပါ - ဆီ၊ ဆော့စ် အပါအဝင် ပါဝင်ပစ္စည်းတိုင်းရဲ့ ပမာဏ၊ ချက်ပုံ၊ သိရင် ချက်ပြီး အလေးချိန် သို့မဟုတ် ထုထည်။ ဆီ စစ်ထုတ်ခဲ့ရင်လည်း ပြောပါ။",
          "**အစားအစာ ခန့်မှန်းမယ်** ကို နှိပ်ပြီး **အစားအစာ ခန့်မှန်းချက်** ကို စစ်ပါ။",
          "မှားနေတာ ပြင်ပြီး သိမ်းပါ။ **အစားအစာ → ချက်နည်းများ** မှာ ပေါ်လာပါမယ်။",
        ),
        tip(
          "ချက်နည်းမှာ **ပါဝင်ပစ္စည်း သို့မဟုတ် ပမာဏ ပြောင်းထားသည်။** လို့ ပေါ်ရင် ပါဝင်ပစ္စည်း တစ်ခုကို ဖယ်ထားတာ သို့မဟုတ် ပမာဏကို ပြောင်းတွက်လို့ မရတော့တာပါ။ ချက်နည်းကို ဖွင့်ပြီး အစားထိုးတာ ရွေးပါ။",
        ),
      ],
    },
    {
      id: "saved-meals",
      heading: "၁၀။ သိမ်းထားတဲ့ အတွဲများ",
      blocks: [
        p(
          "အတွဲဆိုတာ မကြာခဏ အတူစားလေ့ရှိတဲ့ အစားအစာ အစုပါ။ ဥပမာ ပုံမှန် မနက်စာ။ တစ်ချက်နှိပ်ရုံနဲ့ အားလုံး မှတ်ပြီးပါပြီ။",
        ),
        steps(
          "**အသစ် → သိမ်းထားတဲ့ အတွဲ** ကို နှိပ်ပါ။",
          "**အမည်** ပေးပြီး အစားအစာ တစ်ခုချင်းအတွက် **အစားအစာ ထည့်မယ်** ကို နှိပ်ကာ ပမာဏ သတ်မှတ်ပါ (၃၀ ခုအထိ)။",
          "**သိမ်းမယ်** ကို နှိပ်ပါ။ **အစားအစာ → အစားအစာအတွဲများ** မှာ ပေါ်လာပါမယ်။",
        ),
        p(
          "သုံးချင်ရင် **ယနေ့** သို့မဟုတ် **မှတ်တမ်း** မှာ **မှတ်တမ်း ထည့်မယ်** ကို နှိပ်ပါ။ အစားအစာ တစ်ခုချင်းကို သီးခြားမှတ်တမ်းအဖြစ် ထည့်လို့ တစ်ခုချင်း ပြင်/ဖျက်နိုင်ပါတယ်။ အတွဲကို ပြင်ချင် ဖျက်ချင်ရင် **အစားအစာ → အစားအစာအတွဲများ** မှာ နှိပ်ပါ။ အတွဲ ဖျက်လိုက်လို့ မှတ်ပြီးသား မှတ်တမ်းတွေ မပျက်ပါ။",
        ),
      ],
    },
    {
      id: "history",
      heading: "၁၁။ မှတ်တမ်းနှင့် အနှစ်ချုပ်",
      blocks: [
        p(
          "**မှတ်တမ်း** မှာ အရင်ရက်တွေကို ကြည့်နိုင်ပါတယ်။ **အရင်နေ့**၊ **နောက်နေ့** ကို နှိပ်ပါ။ သို့မဟုတ် ရက်စွဲကို နှိပ်ပြီး ပြက္ခဒိန်က ရွေးပါ။ **ယနေ့** လိုပဲ အရင်ရက်တွေမှာ ထည့်၊ ပြင်၊ ဖျက် နိုင်ပါတယ်။",
        ),
        h3("စားသောက်မှတ်တမ်း အနှစ်ချုပ်"),
        list(
          "ရွေးထားတဲ့ ရက်မှာ ဆုံးတဲ့ **၇ ရက်** နဲ့ **၃၀ ရက်** ကြား ပြောင်းကြည့်နိုင်ပါတယ်။",
          "**တစ်ရက် ပျမ်းမျှ ပရိုတင်း** နဲ့ **တစ်ရက် ပျမ်းမျှ ကယ်လိုရီ** ကို အဲဒီအာဟာရ တန်ဖိုး အစုံပါတဲ့ မှတ်ထားသော ရက်တွေနဲ့ပဲ တွက်ပါတယ်။",
          "**ပရိုတင်း ပန်းတိုင် ပြည့်တဲ့ ရက်ဆက်** က ရွေးထားတဲ့ ရက်အထိ ပရိုတင်း ပန်းတိုင် ဆက်တိုက်ပြည့်ခဲ့တဲ့ ရက်အရေအတွက်ပါ။",
          "**နေ့အလိုက် အာဟာရပမာဏ** ဇယားမှာ ရက်တိုင်းအတွက် တိုင်တစ်ခုနဲ့ ပန်းတိုင်ကို မျဉ်းအဖြစ် ပြပါတယ်။ ပရိုတင်းနဲ့ ကယ်လိုရီ ပြောင်းကြည့်နိုင်ပြီး တိုင်ကို နှိပ်ရင် အဲဒီရက်ကို ဖွင့်ပါမယ်။",
        ),
        p(
          "**မှတ်တမ်းမရှိ** ဆိုတာ အဲဒီရက် ဘာမှ မမှတ်ထားတာပါ။ **အာဟာရပမာဏ မပြည့်စုံပါ** ဆိုတာ အဲဒီရက်က မှတ်တမ်း တစ်ခုခုမှာ တန်ဖိုး ကွက်လပ် ရှိနေတာပါ။",
        ),
      ],
    },
    {
      id: "menu",
      heading: "၁၂။ အပတ်စဉ် စားစဉ်",
      blocks: [
        p(
          "**စားစဉ်** မှာ တနင်္လာမှ တနင်္ဂနွေအထိ တစ်ပတ်ချင်းစီ ကြိုတင် စီစဉ်နိုင်ပါတယ်။ **အရင်အပတ်**၊ **နောက်အပတ်**၊ **ဒီအပတ်** နဲ့ ရွှေ့ကြည့်ပါ။ ဖုန်းမှာ တစ်ရက်ချင်း ပြပြီး မျက်နှာပြင်ကျယ်ရင် တစ်ပတ်လုံးကို ကော်လံလိုက် ပြပါတယ်။",
        ),
        p(
          "ပထမဆုံး ဖွင့်တဲ့အခါ စက်ရဲ့ အချိန်ဇုန်ကို **စားစဉ်အတွက် အချိန်ဇုန်** အဖြစ် သိမ်းပါတယ်။ **ဆက်တင် → စားစဉ် ဆက်တင်များ** မှာ ပြောင်းနိုင်ပါတယ်။",
        ),
        h3("စားစဉ် စီစဉ်ခြင်း"),
        steps(
          "အလွတ် (**မစီစဉ်ရသေးပါ**) သို့မဟုတ် စီစဉ်ပြီးသား အချိန်ကို နှိပ်ပါ။",
          "**ဘာစားမလဲ** အောက်မှာ **ဟင်းလျာအမည်** (ကြိုက်တဲ့စာ)၊ **သိမ်းထားတဲ့ အတွဲ** သို့မဟုတ် ပမာဏနဲ့ **အိမ်ချက်နည်း** ကို ရွေးပါ။",
          "အဲဒီအချိန်မှာ ရှိပြီးသားဆိုရင် **ထပ်ထည့်မယ်** သို့မဟုတ် **အားလုံး အစားထိုးမယ်** ကို ရွေးပါ။",
          "**သိမ်းမယ်** ကို နှိပ်ပါ။",
        ),
        p(
          "တစ်ကြိမ်စာမှာ အများဆုံး ၄ မျိုး ထည့်နိုင်ပါတယ်။ ပြင်တဲ့နေရာမှာ တစ်ခုကို **ဖယ်မယ်**၊ **ဒီအချိန်ကို ရှင်းမယ်** သို့မဟုတ် အပတ်တူထဲက တခြားအချိန်နဲ့ **နေရာလဲမယ်** လုပ်နိုင်ပါတယ်။",
        ),
        h3("စုစုပေါင်း"),
        p(
          "ရက်တိုင်းမှာ **တစ်နေ့တာ စားစဉ်စုစုပေါင်း** ကို နေ့စဉ်ပန်းတိုင်နဲ့၊ အပတ်မှာ **တစ်ပတ်စာ စားစဉ်စုစုပေါင်း** ကို တစ်ပတ်စာ ပန်းတိုင်နဲ့ နှိုင်းယှဉ်ပြပါတယ်။ ရိုက်ထည့်ထားတဲ့ ဟင်းလျာအမည်တွေမှာ အာဟာရတန်ဖိုး မရှိလို့ “အာဟာရမသိတာ 2 ခု မပါ” လိုမျိုး ချန်ထားတဲ့ အရေအတွက်ကို ပြပါတယ်။",
        ),
        h3("စားစဉ်မှ မှတ်တမ်းသို့"),
        p(
          "အချိန်တစ်ခုမှာ တစ်မျိုးတည်း ရှိရင် **စားပြီးတာ မှတ်မယ်** ကို နှိပ်ပါ။ အစားအစာ ဖြည့်ပြီးသား မှတ်တမ်းထည့်တဲ့ နေရာ ပွင့်လာလို့ စစ်ပြီး သိမ်းရုံပါပဲ။ အများကြီး ရှိရင် ဖွင့်ပြီး တစ်ခုချင်း မှတ်ပါ။",
        ),
        h3("ရွေးချယ်စရာများ"),
        list(
          "**ဆက်တင် → စားစဉ် ဆက်တင်များ** က **မနက်စာ အကွက်ကို ဖျောက်ထားမယ်** ကို ဖွင့်ရင် စားစဉ်မှာ မနက်စာ ပျောက်သွားပြီး **ယနေ့** မှာလည်း မနက်စာ အလွတ်ဖြစ်နေရင် မပြတော့ပါ။ မှတ်တဲ့အခါ **နေ့လယ်စာ** ကို အရင် ရွေးထားပါမယ်။",
          "စားစဉ် ပြင်ဖို့ အင်တာနက် လိုပါတယ်။ ကိုယ်ပိုင်စက်မှာ အရင်ဖွင့်ဖူးတဲ့ အပတ်ကို အင်တာနက်မရှိလည်း ကြည့်နိုင်ပါတယ်။",
          "ပြင်နေတုန်း တခြားစက် သို့မဟုတ် chat အက်ပ်က စားစဉ်ကို ပြောင်းလိုက်ရင် ပြင်တာကို ပိတ်ပြီး နောက်ဆုံးအပတ်ကို အရင်ကြည့်ခိုင်းပါမယ်။",
        ),
      ],
    },
    {
      id: "ai",
      heading: "၁၃။ AI အကူအညီ",
      blocks: [
        p(
          "AI က အစားအစာ အမည်ကနေ တန်ဖိုး (**AI နဲ့ ဖြည့်မယ်**) သို့မဟုတ် ချက်နည်းစာသားကနေ ဟင်းတစ်ခွက်ရဲ့ တန်ဖိုး (**စာသားမှ AI ဖြင့် ခန့်မှန်းမယ်**) ကို ခန့်မှန်းပေးပါတယ်။ Google Gemini ကို သုံးပါတယ်။ မဖြစ်မနေ မဟုတ်ပါ။ အင်တာနက်မရှိချိန် အပါအဝင် အမြဲ ကိုယ်တိုင် ဖြည့်နိုင်ပါတယ်။",
        ),
        h3("AI ဖွင့်ခြင်း"),
        p("**ဆက်တင် → AI အကူအညီ** ကို ဖွင့်ပြီး တစ်နည်းနည်း ရွေးပါ -"),
        list(
          "**ကိုယ်ပိုင် Gemini API key** - **Google AI Studio မှ key အခမဲ့ ရယူမယ်** ကို နှိပ်ပြီး key ကို ကူးကာ **Gemini API key** မှာ ထည့်ပြီး **Key သိမ်းမယ်** ကို နှိပ်ပါ။ Key ကို စာဝှက်ပြီး သိမ်းလို့ ပြန်ကြည့်လို့ မရပါ။ နောက်ဆုံး စာလုံး ၄ လုံးသာ ပြပါတယ်။ ပြောင်းချင်ရင် **Key အသစ်ဖြင့် အစားထိုးမယ်** သို့မဟုတ် **Gemini key ဖယ်မယ်** ကို သုံးပါ။",
          "**ဝင်ခွင့် PIN (ဂဏန်း ၆ လုံး)** - စားမှတ် ပိုင်ရှင်က PIN ပေးထားရင် ထည့်ပြီး **ချိတ်ဆက်မယ်** ကို နှိပ်ပါ။ PIN နဲ့ တစ်နေ့ AI ၁၀၀ ကြိမ်အထိ သုံးနိုင်ပါတယ်။ အရေအတွက်ကို UTC ည ၁၂ နာရီ (မြန်မာစံတော်ချိန် မနက် ၆ နာရီခွဲ) မှာ ပြန်စပါတယ်။ PIN ၅ ကြိမ် မှားရင် မိနစ် ၁၅ ပိတ်ထားပါမယ်။",
        ),
        p(
          "နှစ်မျိုးလုံး ရှိရင် ကိုယ်ပိုင် key ကို အရင်သုံးပါတယ်။ အပေါ်က အခြေအနေပြစာမှာ ဘာသုံးနေလဲ သို့မဟုတ် **AI ပိတ်ထားပါတယ်** ကို ပြပါတယ်။",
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
      heading: "၁၄။ ChatGPT သို့မဟုတ် Claude မှ စားစဉ် သုံးခြင်း",
      blocks: [
        p(
          "အပတ်စဉ် စားစဉ်ကို ChatGPT သို့မဟုတ် Claude နဲ့ ချိတ်ပြီး “နောက်အပတ် ညစာတွေကို ငါ့ချက်နည်းတွေနဲ့ စီစဉ်ပေး” လိုမျိုး chat ထဲကနေ ကြည့်ခိုင်း၊ စီစဉ်ခိုင်း နိုင်ပါတယ်။",
        ),
        steps(
          "ChatGPT သို့မဟုတ် Claude ရဲ့ connector ဆက်တင်ကို ဖွင့်ပြီး ဒီလိပ်စာနဲ့ custom connector ထည့်ပါ - **{origin}/mcp**",
          "Chat က စားမှတ် အကောင့်ဝင်တဲ့ စာမျက်နှာကို ဖွင့်ပေးပါမယ်။ စားမှတ် အကောင့်နဲ့ ဝင်ပါ။",
          "အကောင့် အီးမေးလ်နဲ့ တောင်းထားတဲ့ ခွင့်ပြုချက် - **စားစဉ်ကို ကြည့်ရန်**၊ **သိမ်းထားတဲ့ အတွဲနဲ့ ချက်နည်းတွေကို ကြည့်ရန်** နဲ့ ရရှိနိုင်ရင် **စားစဉ်ကို ပြင်ဆင်သိမ်းဆည်းရန်** ကို စစ်ပါ။",
          "**ခွင့်ပြုမယ်** ကို ရွေးပါ။ Chat က ကြည့်ရုံပဲ ဆိုရင် **ကြည့်ဖို့ပဲ ခွင့်ပြုမယ်** ကို ရွေးပါ။",
        ),
        p(
          "Chat က အပတ်စဉ် စားစဉ်နဲ့ သိမ်းထားတဲ့ အတွဲ၊ ချက်နည်းတွေရဲ့ အမည်နဲ့ ပမာဏကိုသာ မြင်ရပါတယ်။ နေ့စဉ်မှတ်တမ်း၊ ပန်းတိုင်၊ AI key တို့ကို ဘယ်တော့မှ မမြင်ရပါ။",
        ),
        p(
          "ဖြုတ်ချင်ရင် **ဆက်တင် → စားစဉ် ဆက်တင်များ → ချိတ်ဆက်ထားသော အက်ပ်များ** မှာ **ChatGPT ချိတ်ဆက်မှု ဖြုတ်မယ်** သို့မဟုတ် **Claude ချိတ်ဆက်မှု ဖြုတ်မယ်** ကို နှိပ်ပါ။ ခွင့်ပြုချက် ထပ်ပေးချင်ရင် chat ကနေ ပြန်ချိတ်ပါ။",
        ),
        tip("အကောင့်ဝင်တဲ့ စာမျက်နှာမှာ ချိတ်ဆက်မှု သက်တမ်းကုန်သွားနိုင်တယ်လို့ ပြရင် chat ထဲကနေ ပြန်စပါ။"),
      ],
    },
    {
      id: "calculations",
      heading: "၁၅။ အာဟာရ တွက်နည်း",
      blocks: [
        p("မှတ်တမ်းတိုင်းကို ဒီပုံသေနည်း တစ်ခုတည်းနဲ့ တွက်ပါတယ် -"),
        p(
          "**အညွှန်းပေါ်က အာဟာရတန်ဖိုး × (တူညီတဲ့ ယူနစ်ကို ပြောင်းထားတဲ့ စားသုံးပမာဏ ÷ အညွှန်းပမာဏ)**",
        ),
        p(
          "ဥပမာ - အညွှန်းမှာ 100 g လျှင် 130 kcal ဖြစ်ပြီး ၁ ခွက်ကို 158 g လို့ သတ်မှတ်ထားကာ ၁ ခွက် စားရင် - 130 × (158 ÷ 100) = 205.4 kcal။",
        ),
        list(
          "အာဟာရဓာတ်တစ်မျိုးစီကို သီးခြားတွက်ပြီး ဒဿမ သုံးနေရာအထိ သိမ်းပါတယ်။",
          "မသိတဲ့ တန်ဖိုးက မသိအတိုင်း ရှိနေပါတယ်။ စုစုပေါင်းမှာ ချန်ထားပြီး သုညလို့ ဘယ်တော့မှ မတွက်ပါ။",
          "မှတ်တမ်းတိုင်းက မှတ်ခဲ့တုန်းက တန်ဖိုးနဲ့ ပြောင်းတွက်ပုံကို သိမ်းထားလို့ နောက်မှ အစားအစာ ပြင်ရင်လည်း အရင်ရက်တွေ မပြောင်းပါ။",
        ),
        h3("တွက်နည်းနှင့် ယူနစ်များ"),
        p(
          "**ဆက်တင် → တွက်နည်းနှင့် ယူနစ်များ** မှာ အစားအစာ တစ်ခုချင်းကို ဘယ်လိုတွက်လဲ ကြည့်နိုင်ပါတယ်။ **စမ်းတွက်မယ့် အစားအစာ ရွေးမယ်** ကို ဖွင့်ပြီး အစားအစာ ရွေးကာ ပမာဏ ထည့်ရင် တွက်ထားတဲ့ ရလဒ်ကို ပြပါတယ်။ ဒီမှာ **အချက်အလက် ရင်းမြစ် ကြည့်မယ်**၊ **တန်ဖိုးပြင်ဆင်ချက်** စစ်တာနဲ့ **အညွှန်းတန်ဖိုးနဲ့ အတိုင်းအတာ ပြင်မယ်** လုပ်နိုင်ပါတယ်။",
        ),
        h3("ဒဿမ ပြသပုံ"),
        p(
          "**ဒဿမ ပြသပုံ** အောက်မှာ **ကယ်လိုရီ ဒဿမ** နဲ့ **ပရိုတင်း ဒဿမ** ကို 0၊ 1 သို့မဟုတ် 2 နေရာ ရွေးနိုင်ပါတယ်။ ပြပုံကိုသာ ပြောင်းပြီး သိမ်းထားတဲ့ တန်ဖိုးကို မပြောင်းပါ။",
        ),
      ],
    },
    {
      id: "offline",
      heading: "၁၆။ အင်တာနက်မရှိဘဲ သုံးခြင်းနှင့် sync",
      blocks: [
        h3("ကိုယ်ပိုင်စက် နှင့် မျှဝေသုံးစက်"),
        list(
          "**ကိုယ်ပိုင်စက်** - အကောင့်ဝင်တုန်းက “ကိုယ်ပိုင်စက်ပါ” ကို အမှန်ခြစ်ခဲ့ရင် မှတ်တမ်းကို စက်ပေါ်မှာ သိမ်းထားပါတယ်။ အင်တာနက်မရှိလည်း အက်ပ်ဖွင့်၊ မှတ်၊ ပြင်၊ မှတ်တမ်းကြည့် နိုင်ပြီး အင်တာနက် ပြန်ရရင် အလိုအလျောက် တင်ပေးပါတယ်။",
          "**မျှဝေသုံးစက်** - အကောင့်ထွက်ပြီးရင် ဘာမှ မကျန်ပါ။ မှတ်တမ်းအတွက် အင်တာနက် လိုပါတယ်။ ပြောင်းချင်ရင် အကောင့်ထွက်ပြီး အမှန်ခြစ်ကာ ပြန်ဝင်ပါ။",
        ),
        p(
          "**ဆက်တင် → အင်တာနက်မရှိဘဲ သုံးခြင်း** မှာ **အင်တာနက်မရှိလည်း အက်ပ် ဖွင့်လို့ရပါတယ်** နဲ့ **အင်တာနက်မရှိလည်း မှတ်တမ်း ကြည့်လို့ရပါတယ်** ဖြစ်မဖြစ် ပြပါတယ်။ အကောင့်ဝင်ပြီးရင် ပြင်ဆင်မှု ပြီးအောင် တစ်ကြိမ် အင်တာနက် ချိတ်ပါ။",
        ),
        h3("ပြင်ဆင်ချက် မသိမ်းရသေးရင်"),
        p(
          "Server က ပြင်ဆင်ချက်ကို လက်မခံရင် **မသိမ်းရသေးပါ** လို့ ပြပါမယ်။ **ထပ်စမ်းမယ်**၊ ပြင်ဖို့ **မသိမ်းရသေးတာ ပြန်ပြင်မယ်** သို့မဟုတ် ပယ်ဖို့ **ပယ်မယ်** ကို ရွေးပါ။ တခြားစက်ကနေ အရာတစ်ခုတည်းကို ပြင်ထားရင် **ဒီအရာကို တခြားနေရာက ပြင်ထားပါတယ်** လို့ ပြပါမယ်။ ကိုယ့်ပြင်ဆင်ချက်ကို ပယ်ပြီး နောက်ဆုံးမူကို ကြည့်ကာ ပြန်ပြင်ပါ။",
        ),
        h3("အပ်ဒိတ်များ"),
        p(
          "ဗားရှင်းအသစ် ရလာရင် **စားမှတ် ဗားရှင်းအသစ် ရပါပြီ။** နဲ့ **အခု အပ်ဒိတ်လုပ်မယ်** ကို ပြပါမယ်။ ထည့်လက်စ မှတ်တမ်းကို အရင် သိမ်း သို့မဟုတ် ပယ်ပါ။ သိမ်းထားတာတွေ တင်ပြီးမှ အပ်ဒိတ် လုပ်လို့ရပါမယ်။ တခြား window မှာ အပ်ဒိတ်ပြီးသွားရင် ပြောတဲ့အတိုင်း ပြန်ဖွင့်ပါ။",
        ),
        note(
          "အကောင့်မထွက်ခင် **အားလုံး သိမ်းပြီး** ပေါ်တဲ့အထိ စောင့်ပါ။ မျှဝေသုံးစက်မှာ မတင်ရသေးတာတွေ ပျောက်သွားနိုင်ပါတယ်။",
        ),
      ],
    },
    {
      id: "account",
      heading: "၁၇။ သင့်ဒေတာနှင့် အကောင့်",
      blocks: [
        p("အားလုံးကို **ဆက်တင် → အကောင့်** မှာ တွေ့နိုင်ပါတယ်။"),
        list(
          "**JSON ဖိုင် ထုတ်မယ်** သို့မဟုတ် **CSV ဖိုင် ထုတ်မယ်** - ဒေတာအားလုံးကို ဒေါင်းလုဒ်လုပ်ပါ။ JSON က အပြည့်အစုံ ဖြစ်ပြီး CSV ကို spreadsheet မှာ ဖွင့်နိုင်ပါတယ်။",
          "**စကားဝှက် ပြန်သတ်မှတ်မယ်** - အီးမေးလ်ဆီ လင့်ခ် ပို့ပေးပါတယ်။ Google နဲ့ ဝင်တဲ့ အကောင့်မှာ မပြပါ။",
          "**အကောင့် ထွက်မယ်** - ပြင်ဆင်ချက်အားလုံး သိမ်းပြီးမှ ထွက်လို့ရပါတယ်။",
          "**အကောင့်ဖျက်မယ်** - အကောင့်၊ မှတ်တမ်း၊ အစားအစာ၊ စားစဉ်၊ AI key နဲ့ အက်ပ်ချိတ်ဆက်မှုများ အပြီးအပိုင် ပျက်ပါမယ်။ လိုအပ်ရင် ဖိုင်အရင်ထုတ်ပြီး စကားဝှက် ထည့်ကာ **အကောင့်ကို အပြီးအပိုင် ဖျက်မယ်** ကို နှိပ်ပါ။ Google အကောင့်ဆိုရင် **Google နဲ့ အတည်ပြုပြီး ဖျက်မယ်** ကို နှိပ်ပြီး Google အကောင့် အတူတူကို ရွေးပါ။",
        ),
        p(
          "သင့်မှတ်တမ်းကို သင့်အကောင့်တစ်ခုတည်းက ကြည့်နိုင်ပါတယ်။ ဘာသိမ်းသလဲ၊ ဘယ်သူ လုပ်ဆောင်သလဲ၊ ဘယ်လောက်ကြာ ထားသလဲ ဆိုတာ [ကိုယ်ရေးအချက်အလက် မူဝါဒ](/privacy) နဲ့ [ဝန်ဆောင်မှု စည်းမျဉ်းများ](/terms) မှာ ကြည့်ပါ။",
        ),
      ],
    },
    {
      id: "faq",
      heading: "၁၈။ ပြဿနာ ဖြေရှင်းခြင်း",
      blocks: [
        h3("“ဒီယူနစ်ကို ပြောင်းတွက်လို့မရသေးပါ”"),
        p(
          "အဲဒီအစားအစာမှာ အဲဒီယူနစ်အတွက် အချိုး မရှိသေးပါ။ ရတဲ့ယူနစ် ရွေးပါ သို့မဟုတ် အစားအစာ ပြင်တဲ့နေရာက **အိမ်သုံး အတိုင်းအတာ** မှာ ထည့်ပါ။",
        ),
        h3("စုစုပေါင်း နည်းနေသလိုပဲ"),
        p(
          "**မသိတဲ့ အာဟာရတန်ဖိုးတွေကို စုစုပေါင်းမှာ ချန်ထားပါတယ်။** လို့ ပေါ်ရင် အစားအစာ တစ်ခုမှာ ကယ်လိုရီ သို့မဟုတ် ပရိုတင်း ကွက်လပ် ဖြစ်နေပါတယ်။ အညွှန်းကနေ သို့မဟုတ် AI နဲ့ ဖြည့်ပါ။",
        ),
        h3("AI ခလုတ်တွေ နှိပ်လို့ မရဘူး"),
        p(
          "AI အတွက် အင်တာနက်နဲ့ Gemini key သို့မဟုတ် ဝင်ခွင့် PIN လိုပါတယ်။ [AI အကူအညီ](#ai) ကို ကြည့်ပါ။",
        ),
        h3("စားစဉ် ပြင်လို့ မရဘူး"),
        p("စားစဉ် ပြင်ဖို့ အင်တာနက် လိုပါတယ်။ ချိတ်ပြီး ပြန်စမ်းပါ။"),
        h3("“ဒီစက်မှာ မှတ်တမ်းကြည့်ဖို့ အင်တာနက် လိုပါတယ်”"),
        p(
          "မျှဝေသုံးစက်အဖြစ် ဝင်ထားတာပါ။ အကောင့်ထွက်ပြီး **ကိုယ်ပိုင်စက်ပါ** ကို အမှန်ခြစ်ကာ ပြန်ဝင်ပါ။",
        ),
        h3("“တစ်ခုခု မှားသွားပါတယ်”"),
        p(
          "**ပြန်ဖွင့်မယ်** ကို နှိပ်ပါ။ သိမ်းပြီးသား မှတ်တမ်းတွေ မပျောက်ပါ။ အမှားကို ပြင်နိုင်အောင် အလိုအလျောက် သတင်းပို့ပါတယ်။",
        ),
        h3("အခုထိ အဆင်မပြေသေးရင်"),
        p(
          "[ကိုယ်ရေးအချက်အလက် မူဝါဒ](/privacy) မှာပါတဲ့ အီးမေးလ်ကို ဆက်သွယ်ပါ။ ဘာလုပ်နေတုန်းလဲ၊ ဘာဖြစ်မယ်လို့ မျှော်လင့်ခဲ့လဲ၊ ဘာမြင်ရလဲ ဆိုတာ ရေးပေးပါ။",
        ),
        note(
          "စားမှတ်သည် အာဟာရ ခန့်မှန်းချက်သာ ပေးပြီး ဆေးပညာဆိုင်ရာ အကြံဉာဏ် မဟုတ်ပါ။ ကျန်းမာရေး သို့မဟုတ် အစားအသောက်အတွက် ဆရာဝန် သို့မဟုတ် အာဟာရပညာရှင်နဲ့ တိုင်ပင်ပါ။",
        ),
      ],
    },
  ],
};

export const guideDocuments: Record<Language, GuideDocument> = { en, my };
