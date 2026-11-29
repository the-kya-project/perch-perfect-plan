"""Every changed or new 1.21a screen: its base (an approved original) and the
wording swapped in. `orig` names the approved screen it sits next to on the
comparison page (None = a new screen)."""

FREE = "[your free months end]"
SEASON = "[free season end]"

# ---------------------------------------------------------------- 1. gift and rescue
GIFT_RESCUE = [
    dict(
        name="Gift-CardStep", base="CardStepSeasonMember", orig="CardStepSeasonMember",
        title="Card step, gift holder",
        swap=[
            ("Add a card now to stay in the Flock after the free season. You won't pay anything until [free season end].",
             f"Add a card now to stay in the Flock after your gift. You won't pay anything until {FREE}."),
            ("Until [free season end]</span>", f"Until {FREE}</span>"),
            ("Everything in the Flock stays free, just like now.",
             "Everything in the Flock stays free: the free season, then your gift."),
            (">[free season end]</span><span", f">{FREE}</span><span"),
        ],
    ),
    dict(
        name="Rescue-CardStep", base="CardStepSeasonMember", orig="CardStepSeasonMember",
        title="Card step, rescue adopter",
        swap=[
            ("Add a card now to stay in the Flock after the free season. You won't pay anything until [free season end].",
             f"Add a card now to stay in the Flock after your six free months. You won't pay anything until {FREE}."),
            ("Until [free season end]</span>", f"Until {FREE}</span>"),
            ("Everything in the Flock stays free, just like now.",
             "Your six free months, for adopting a rescue parrot, cover everything in the Flock."),
            (">[free season end]</span><span", f">{FREE}</span><span"),
        ],
    ),
    dict(
        name="Gift-Checkout", base="BillingCheckout", orig="BillingCheckout",
        title="Checkout, gift holder or rescue adopter",
        swap=[
            ("Free until [free season end]", f"Free until {FREE}"),
            ("You won't be charged until [free season end].", f"You won't be charged until {FREE}."),
        ],
    ),
    dict(
        name="Gift-Welcome", base="BillingWelcome", orig="BillingWelcome",
        title="You're all set, gift holder or rescue adopter",
        swap=[
            ("Your place in the Flock is saved for after the free season. Nothing changes until then.",
             "Your place in the Flock is saved for after your free months. Nothing changes until then."),
            (">[free season end]</span>", f">{FREE}</span>"),
        ],
    ),
    dict(
        name="Gift-Membership", base="BillingMembership", orig="BillingMembership",
        title="Membership and billing, gift holder or rescue adopter",
        swap=[
            ("Free season · you're all set for after", "Gift membership · you're all set for after"),
            (">[free season end]</span>", f">{FREE}</span>"),
        ],
    ),
]

# ---------------------------------------------------------------- 3. new screens
END = "[end date]"
GRACE_END = "[7 days later]"

SAVED = """    <section style="background: #ffffff; border-radius: 20px; padding: 20px; display: flex; flex-direction: column; gap: 14px">
      <h2 style="margin: 0 0 2px; font-family: 'Newsreader', Georgia, serif; font-size: 22px; font-weight: 700; color: #1a3d2e">Everything is saved</h2>
      <div class="perk"><span class="tick">✓</span><span>Your posts, comments and photos</span></div>
      <div class="perk"><span class="tick">✓</span><span>Your journeys and clips</span></div>
      <div class="perk"><span class="tick">✓</span><span>Your profile, chapter and badges</span></div>
      <p style="margin: 0; font-size: 14px; line-height: 1.45; color: #5f5e5a">Your birds' care plans, weights and health checks aren't part of the Flock. They stay free in the app, as always.</p>
    </section>"""
PERK_CSS = ('.sum{display:flex;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid #e3ebe2;font-size:15px}',
            '.sum{display:flex;justify-content:space-between;gap:12px;padding:14px 0;border-top:1px solid #e3ebe2;font-size:15px}\n'
            '.perk{display:flex;gap:12px;align-items:flex-start;font-size:15px;line-height:1.45;color:#3d4f45}\n'
            '.tick{width:24px;height:24px;flex-shrink:0;border-radius:999px;background:#cdeab0;color:#1a3d2e;display:grid;place-items:center;font-size:13px;font-weight:700}')


def reminder(name, button, note, **kw):
    return dict(
        name=name, base="membership-alerts", orig=None, title="Reminder, 7 days before free time ends",
        blocks=[
            dict(type="alert", kind="soon", title="Your free time ends in 7 days",
                 body=kw.get("body", f"On {END}, your free time in the Flock ends. Add a card to stay. You won't pay anything until then."),
                 button=button, note=note, disabled=kw.get("disabled", False), second=kw.get("second")),
            dict(type="summary", rows=[("Free until", END), ("Card", "None yet")]),
        ],
    )


def grace(name, button, note, **kw):
    return dict(
        name=name, base="membership-alerts", orig="BillingPastDue", title="Grace period reminder",
        blocks=[
            dict(type="alert", kind="grace", title="Your free time ended",
                 body=kw.get("body", f"You're still in the Flock until {GRACE_END}. Add a card by then to keep your place. Nothing you've shared is lost."),
                 button=button, note=note, second=kw.get("second")),
            dict(type="summary", rows=[("Free time ended", END), ("Access until", GRACE_END), ("Card", "None yet")]),
        ],
    )


def paused(name, button, note, body="Add a card to turn it back on. You\'ll pick up right where you left off."):
    blk = [dict(type="raw", html=(
        '    <section style="background: #ffffff; border: 2px solid #1a3d2e; border-radius: 20px; padding: 20px; display: flex; flex-direction: column; gap: 12px">\n'
        '      <div style="display: flex; align-items: center; gap: 12px">\n'
        '        <span style="width: 40px; height: 40px; flex-shrink: 0; border-radius: 999px; background: #1a3d2e; color: #f2b33d; display: grid; place-items: center"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg></span>\n'
        '        <span style="font-size: 17px; font-weight: 700; color: #1a3d2e">Your membership is paused</span>\n'
        '      </div>\n'
        f'      <p style="margin: 0; font-size: 15px; line-height: 1.5; color: #3d4f45">{body}</p>\n'
        + (f'      <button type="button" style="width: 100%; min-height: 52px; border-radius: 999px; border: 2px solid #1a3d2e; background: #f2b33d; color: #1a3d2e; font-family: \'DM Sans\', sans-serif; font-size: 16px; font-weight: 700">{button}</button>\n' if button else "")
        + (f'      <p style="margin: 0; text-align: center; font-size: 13px; line-height: 1.45; color: #5f5e5a">{note}</p>\n' if note else "")
        + '    </section>')),
        dict(type="raw", html=SAVED)]
    return dict(name=name, base="membership-alerts", orig=None, title="Paused membership", blocks=blk,
                swap=[PERK_CSS])


NEW_WEB = [
    reminder("New-Reminder7-Web", "Add my card", None),
    grace("New-Grace7-Web", "Add my card", None),
    paused("New-Paused-Web", "Add a card", None),
]


# ---------------------------------------------------------------- shared bottoms
LOCK = '<svg style="vertical-align: -2px; margin-right: 4px" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'


def bottom_button(label, note, sub=None):
    out = ('    <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 6px">\n'
           f'      <button type="button" style="width: 100%; min-height: 56px; border-radius: 999px; border: 2px solid #1a3d2e; background: #f2b33d; color: #1a3d2e; font-family: \'DM Sans\', sans-serif; font-size: 17px; font-weight: 700">{label}</button>\n')
    if sub:
        out += f'      <p style="margin: 0; text-align: center; font-size: 13px; line-height: 1.45; color: #3d4f45">{sub}</p>\n'
    out += f'      <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #5f5e5a; text-align: center">{note}</p>\n'
    return out + '    </div>\n'


def bottom_note(title, text):
    return ('    <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 6px; padding: 18px; border-radius: 20px; background: #ffffff; border: 2px dashed #9bcab8">\n'
            f'      <span style="font-size: 16px; font-weight: 700; color: #1a3d2e">{title}</span>\n'
            f'      <span style="font-size: 14px; line-height: 1.5; color: #3d4f45">{text}</span>\n'
            '    </div>\n')


SITE = "app.thekyaproject.com"
ANDROID_NOTE = f"Memberships are set up on the Kya &amp; Co. website. Sign in at {SITE} with this account, then come back here."
ANDROID = [
    dict(name="Android-CardStep", base="crew", orig="Original-CrewCardStep", title="Card step, Android app",
         bottom=bottom_note("Finish on the website", ANDROID_NOTE)),
    reminder("Android-Reminder7", None, f"Add a card on the Kya &amp; Co. website: {SITE}"),
    grace("Android-Grace7", None, f"Add a card on the Kya &amp; Co. website: {SITE}"),
    paused("Android-Paused", None, f"Add a card on the Kya &amp; Co. website: {SITE}"),
]


# ---------------------------------------------------------------- 2. iPhone
MO = '<span style="font-family: \'DM Sans\', sans-serif; font-size: 14px; font-weight: 500">/mo</span>'
YR = '<span style="font-family: \'DM Sans\', sans-serif; font-size: 14px; font-weight: 500">/yr</span>'
# Apple: the billed amount must be the most prominent price; per month is secondary.
APPLE_TILES = [
    ("$25" + MO, "€299.99" + YR), ("$300 once a year", "About €25 a month"),
    ("$30" + MO, "€29.99" + MO),
    ("$37" + MO, "€449.99" + YR), ("$444 once a year", "About €37.50 a month"),
    ("$45" + MO, "€44.99" + MO),
    (">Save $96<", ">Save €90<"),
]
APPLE_NOTE = ('Paid with your Apple ID · <a href="#">Restore purchases</a><br>'
              '<a href="#">Terms of Use</a> · <a href="#">Privacy Policy</a>')

IPHONE = [
    # ---- US: the same screen, the button opens our web checkout in Safari
    dict(name="iPhoneUS-CardStep", base="crew", orig="Original-CrewCardStep",
         title="Card step, iPhone app, US",
         bottom=bottom_button("Add my card · $0 today",
                              LOCK + "Secure checkout with Stripe · Cancel anytime",
                              sub=f"Opens our checkout in Safari. Prefer to pay with Apple? You can from {SEASON}, when your free time ends.")),
    # ---- outside the US (the Netherlands): the same screen, ending with Apple's sheet
    dict(name="iPhoneNL-CardStep", base="crew", orig="Original-CrewCardStep",
         title="Card step, iPhone app, outside the US",
         swap_all=[("font-size: 30px; font-weight: 700; line-height: 1.05", "font-size: 25px; font-weight: 700; line-height: 1.1")],
         swap=APPLE_TILES + [
             ("Add a card now to stay in the Flock after the free season. You won't pay anything until [free season end].",
              f"Your free time ended on {END}. Pick a plan to stay in the Flock."),
             ("Add your card. $0 due today.", "Start with your Apple ID. Apple charges your first payment today."),
             ("Until [free season end]</span>", "After that</span>"),
             ("Everything in the Flock stays free, just like now.", "Your membership renews automatically at the same price until you cancel."),
             (">[free season end]</span><span", ">Cancel anytime</span><span"),
             ("Your first charge of $300, then once a year. Cancel before this date and you won't be charged.",
              "In your iPhone's Settings, under your name, then Subscriptions. Cancel at least a day before it renews."),
         ],
         bottom=bottom_button("Continue with Apple", APPLE_NOTE,
                              sub="€299.99 a year, renews automatically")),
    dict(name="iPhoneNL-AppleSheet", base="file", file="apple-sheet.html", orig="BillingCheckout",
         title="Apple's payment sheet"),
    dict(name="iPhoneNL-Welcome", base="BillingWelcome", orig="BillingWelcome",
         title="You're all set, paid with Apple",
         swap=[
             ("Your place in the Flock is saved for after the free season. Nothing changes until then.",
              "You're a member of the Flock. Apple will renew it on [renewal date]."),
             ('<span style="color: #5f5e5a">Free until</span><span style="font-weight: 700">[free season end]</span>',
              '<span style="color: #5f5e5a">Renews</span><span style="font-weight: 700">[renewal date]</span>'),
             ('<span style="color: #5f5e5a">Card</span><span style="font-weight: 700">Ending in [1234]</span>',
              '<span style="color: #5f5e5a">Paid with</span><span style="font-weight: 700">Apple ID</span>'),
         ]),
    dict(name="iPhoneNL-Membership", base="BillingMembership", orig="BillingMembership",
         title="Membership and billing, paid with Apple",
         swap=[
             ("Free season · you're all set for after", "Paid through Apple"),
             (">Card on file<", ">Active<"),
             ('<span style="color: #5f5e5a">First charge</span><span style="font-weight: 700">[free season end]</span>',
              '<span style="color: #5f5e5a">Renews</span><span style="font-weight: 700">[renewal date]</span>'),
             ('<span style="color: #5f5e5a">Card</span><span style="font-weight: 700">Ending in [1234]</span>',
              '<span style="color: #5f5e5a">Paid with</span><span style="font-weight: 700">Apple ID</span>'),
             (">Manage billing<", ">Manage in Settings<"),
             ("Change your card or plan, or cancel, any time.",
              "Apple handles your payment. Change your plan or cancel in your iPhone's Settings."),
         ]),
    # ---- reminders, grace and paused in the app
    reminder("iPhoneUS-Reminder7", "Add my card", f"Opens our checkout in Safari. You can also pay with Apple from {END}."),
    reminder("iPhoneNL-Reminder7", f"Start with Apple on {END}",
             "Apple charges on the day you start, so this opens when your free time ends. You'll then have 7 days.",
             body=f"On {END}, your free time in the Flock ends. You can start your membership with your Apple ID that day.",
             disabled=True),
    grace("iPhoneUS-Grace7", "Add my card", "Opens our checkout in Safari.", second="Pay with Apple"),
    grace("iPhoneNL-Grace7", "Pick a plan", "Paid with your Apple ID. Apple charges on the day you start.",
          body=f"You're still in the Flock until {GRACE_END}. Pick a plan by then to keep your place. Nothing you've shared is lost."),
    paused("iPhoneUS-Paused", "Add a card", "Opens our checkout in Safari. You can also pay with Apple."),
    paused("iPhoneNL-Paused", "Pick a plan", "Paid with your Apple ID.",
           body="Pick a plan to turn it back on. You'll pick up right where you left off."),
]

SCREENS = GIFT_RESCUE + NEW_WEB + IPHONE + ANDROID
