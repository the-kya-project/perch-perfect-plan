TITLE = "Flock billing in the apps"

INTRO = """<p class="lede">The app billing mockups (backlog 1.21 and 1.22), each next to the approved screen it came from. App members see the screens approved for the web (the 1.14a card step and checkout, and the 1.15a Kya's Crew options). Only the pay button and the wording that has to change for Apple or Google differ. Held for Brittany's OK. Rules checked Nov 29, 2026. Placeholders in brackets, like [end date], are filled in by the app.</p>"""


def F(screen, label, kind):
    return dict(screen=screen, label=label, kind=kind)


RULES = """
<div class="table-wrap"><table>
<thead><tr><th>Where</th><th>What you asked for</th><th>Allowed today?</th><th>What the mockups do</th></tr></thead>
<tbody>
<tr><td><strong>Web</strong>, anywhere</td><td>The approved screens, with Stripe</td><td class="ok">Yes</td><td>Unchanged, apart from the gift and rescue dates and the three new screens.</td></tr>
<tr><td><strong>iPhone, US</strong></td><td>The pay button opens our web checkout in Safari</td><td><span class="ok">Yes, with one condition.</span> Since May 2025 Apple lets US apps link to web checkout with no fee. <span class="no">But Apple still expects its own purchase to be offered for the same membership</span> (guidelines 3.1.1 and 3.1.3(b)). In 2026 Apple made Patreon add in-app purchase next to its web checkout. Apple may also stop the web link from being more prominent than Apple's button.</td><td>From the day free time ends, "Add my card" (Safari) and "Pay with Apple" sit side by side at the same size. Before that day only the web link shows, because only the web can wait until [end date] to charge.</td></tr>
<tr><td><strong>iPhone, outside the US</strong> (the Netherlands)</td><td>The same screens, ending with Apple's payment sheet</td><td class="ok">Yes</td><td>The same screens, with Apple's prices in euros and the yearly price shown first (Apple requires the amount billed to be the biggest price). The button opens Apple's sheet. In the EU a web link is also possible (10% to Apple in the Small Business Program, a 12-month commitment, Apple's own warning sheet, iOS 26.2 or later), but these mockups don't use it.</td></tr>
<tr><td><strong>Android, US</strong></td><td>The pay button opens our web checkout, if enrolling with Google is reasonable</td><td><span class="ok">Allowed.</span> <span class="no">Enrolling isn't worth it for us yet:</span> it costs 10% on every subscription and renewal, plus Google's Play Billing Library in the app, Google's own screen before leaving, and reporting every purchase and renewal to Google. Google's own billing costs 15%, so the link saves about 2% after Stripe's fees.</td><td>No pay button. A "Finish on the website" note with the address as plain text, no link. Google allows this in any country for an app that sells nothing itself.</td></tr>
<tr><td><strong>Android, outside the US</strong></td><td>The screens with a note to finish on the web</td><td class="ok">Yes, as long as the address isn't a link or button.</td><td>The same as the US. In the Netherlands, Google's EEA program would allow a link (10%), but it needs the same native work.</td></tr>
</tbody></table></div>"""

FALLBACK = """
<p><strong>If Apple wins its appeal</strong> (Supreme Court No. 25-1311, argument Jan 11, 2027): the question there is the contempt finding, and the case would go back to the trial court. In August 2026 Apple asked that court for a 15% fee on US web-link sales (10% on renewals, 5% in the Small Business Program). Two settings cover it, with no new screens:</p>
<ul>
<li><strong>A fee comes back, at about the Small Business rate:</strong> keep the Safari button. 5% plus Stripe's fees still costs less than Apple's 15%. Members who pay on the web from then on are counted in Apple's monthly report.</li>
<li><strong>The link is restricted again or the fee is close to Apple's own cut:</strong> one setting turns the US link off. US iPhone members then get the Netherlands screens (Apple's sheet only), and anyone who already pays on the web keeps paying on the web.</li>
</ul>
<p>The link should be a per-country setting from the start, so this is a setting change, not a new build.</p>"""

APPLE_DATES = """
<p><strong>Apple can't charge on a date we choose.</strong> Apple's free trials have fixed lengths (3 days, 1 or 2 weeks, 1, 2, 3 or 6 months, or a year) that start on the day someone buys. Apple has no equivalent of Stripe's "first charge on [date]". So "$0 until [date]" isn't possible with Apple. The honest closest wording:</p>
<ul>
<li>Before free time ends: no Apple button. The reminder says <em>"You can start your membership with your Apple ID that day"</em> and shows a greyed-out "Start with Apple on [end date]".</li>
<li>From [end date], through the 7 days of grace: <em>"Start with your Apple ID. Apple charges your first payment today."</em> The button reads "Continue with Apple" (not "Add my card · $0 today"), and the footer reads "You'll pay with your Apple ID." above the Restore purchases, Terms of Use and Privacy Policy links (not "Secure checkout with Stripe").</li>
<li>The other option is a one-month Apple trial offered a month ahead. Each person's trial starts when they buy, so most first charges would land a few days before or after [end date], and the screen would have to show Apple's date, not ours. It also uses up each person's one Apple introductory offer. Not recommended.</li>
</ul>"""

SECTIONS = [
    dict(id="rules", short="Rules by country", title="Where your preference is and isn't allowed", body=RULES + FALLBACK, rows=[]),
    dict(id="gift", short="Gift and rescue dates", title="1. Gift holders and rescue adopters see their own date",
         body="<p>Your rule: nobody is charged until their own free months are up. For a gift holder or rescue adopter, every \"[free season end]\" becomes \"[your free months end]\", the end of their gift or six rescue months. On the web, Stripe's first charge moves to that date as well (backlog 1.21).</p>",
         rows=[
             dict(title="Card step, gift holder", notes=["Header, timeline and first-charge date use their own end date; the middle step says the free season comes first, then the gift."],
                  frames=[F("CardStepSeasonMember", "Approved: card step, free season", "approved"), F("Gift-CardStep", "Gift holder", "changed")]),
             dict(title="Card step, rescue adopter", notes=["\"Your six free months for adopting a rescue parrot cover everything in the Flock.\""],
                  frames=[F("CardStepSeasonMember", "Approved: card step, free season", "approved"), F("Rescue-CardStep", "Rescue adopter", "changed")]),
             dict(title="Checkout", frames=[F("BillingCheckout", "Approved: checkout", "approved"), F("Gift-Checkout", "Gift holder or rescue adopter", "changed")]),
             dict(title="You're all set", frames=[F("BillingWelcome", "Approved: you're all set", "approved"), F("Gift-Welcome", "Gift holder or rescue adopter", "changed")]),
             dict(title="Membership and billing", notes=["Not on your list, but it showed the same date, so it changes too. A rescue adopter sees \"Your six free months cover you until [your free months end].\""],
                  frames=[F("BillingMembership", "Approved: membership and billing", "approved"), F("Gift-Membership", "Gift holder or rescue adopter", "changed")]),
         ]),
    dict(id="apple", short="Apple's payment sheet", title="2. Where Apple's payment sheet takes over", body=APPLE_DATES,
         rows=[
             dict(title="Card step, iPhone outside the US", notes=["Prices come from Apple in the local currency. Euros are samples.", "The yearly tile shows €299.99/yr first and \"That's about €25 a month.\" second, because Apple wants the amount billed to be the biggest price. The web keeps $25/mo first.", "How it works: Today (Apple charges today), After that (renews automatically), Cancel anytime (iPhone Settings)."],
                  frames=[F("Original-CrewCardStep", "Approved: card step with Kya's Crew", "approved"), F("iPhoneNL-CardStep", "iPhone, outside the US", "changed")]),
             dict(title="Apple's sheet replaces our checkout", notes=["iOS draws this sheet, not us. It's shown here for reference only, and Apple's real wording may differ."],
                  frames=[F("BillingCheckout", "Approved: checkout (Stripe)", "approved"), F("iPhoneNL-AppleSheet", "Apple's sheet", "changed")]),
             dict(title="You're all set", frames=[F("BillingWelcome", "Approved", "approved"), F("iPhoneNL-Welcome", "Paid with Apple", "changed")]),
             dict(title="Membership and billing", notes=["\"Manage in Settings\" opens Apple's subscription screen. We can't change an Apple subscription ourselves."],
                  frames=[F("BillingMembership", "Approved", "approved"), F("iPhoneNL-Membership", "Paid with Apple", "changed")]),
         ]),
    dict(id="links", short="Links out", title="Where the button opens the web",
         body="<p>US iPhone (while the court order stands). After \"Add my card\" in Safari, the member comes back to the approved \"Confirming your card\" screen, unchanged.</p>",
         rows=[
             dict(title="Card step, iPhone in the US", notes=["Same as the web, with one line under the button: \"This opens our secure checkout in Safari. If you'd rather pay with Apple, you can start on [free season end], when your free time ends.\""],
                  frames=[F("Original-CrewCardStep", "Approved", "approved"), F("iPhoneUS-CardStep", "iPhone, US", "changed"), F("BillingConfirming", "Back in the app (unchanged)", "same")]),
             dict(title="Android, every country", notes=["No button and no link. Google allows describing where to buy, as long as nothing in the app is a link or button that leads to payment."],
                  frames=[F("Original-CrewCardStep", "Approved", "approved"), F("Android-CardStep", "Android app", "changed")]),
         ]),
    dict(id="new", short="New screens", title="3. New screens: the reminder, the grace period and the pause",
         body="<p>Shown in Membership and billing (and as a banner at the top of the Feed, linking there) to members with no card or Apple subscription. They're in the app and on the web only: no email or push. You send any emails yourself. \"Free time\" covers the free season, a gift or rescue months. These follow the approved past-due screen's layout.</p>",
         rows=[
             dict(title="7 days before free time ends", frames=[
                 F("New-Reminder7-Web", "Web", "new"), F("iPhoneUS-Reminder7", "iPhone, US", "new"),
                 F("iPhoneNL-Reminder7", "iPhone, outside the US", "new"), F("Android-Reminder7", "Android", "new")]),
             dict(title="The 7-day grace period", notes=["Access continues for 7 days after free time ends. Shown next to the approved past-due screen, whose layout it follows."], frames=[
                 F("BillingPastDue", "Approved: payment didn't go through", "approved"),
                 F("New-Grace7-Web", "Web", "new"), F("iPhoneUS-Grace7", "iPhone, US", "new"),
                 F("iPhoneNL-Grace7", "iPhone, outside the US", "new"), F("Android-Grace7", "Android", "new")]),
             dict(title="Paused membership", notes=["Everything is kept. The care app stays free and is never paused."], frames=[
                 F("New-Paused-Web", "Web", "new"), F("iPhoneUS-Paused", "iPhone, US", "new"),
                 F("iPhoneNL-Paused", "iPhone, outside the US", "new"), F("Android-Paused", "Android", "new")]),
         ]),
]
