import { createFileRoute } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import i18next from "i18next";
import { SUPPORT_EMAIL } from "@/lib/support";
import { LegalHeading, LegalLink, LegalMail, LegalPage, LegalStrong, LegalUpdated } from "@/components/legal";

export const Route = createFileRoute("/delete-account")({
  head: () => ({
    meta: [
      { title: i18next.t("deleteAccountPage.metaTitle", "Delete your account — Kya & Co.") },
      { name: "description", content: i18next.t("deleteAccountPage.metaDescription", "How to delete your Kya & Co. account and what happens to your data.") },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: DeleteAccountPage,
});

/** The support address as a mailto link. */
const mail = <LegalMail href={`mailto:${SUPPORT_EMAIL}`} />;
const b = <LegalStrong />;

function DeleteAccountPage() {
  const { t } = useTranslation();
  const email = { email: SUPPORT_EMAIL };
  return (
    <LegalPage title={t("deleteAccountPage.title", "Delete your account")}>
      <p>
        {t("deleteAccountPage.intro", "Kya & Co. is published by The Kya Project, LLC. This page explains how to delete your account and exactly what happens to your data when you do.")}
      </p>

      <LegalHeading>{t("deleteAccountPage.howHeading", "How to request deletion")}</LegalHeading>
      <p>
        {t("deleteAccountPage.howBody", "You can delete your own account from inside the app, without contacting us. It takes effect immediately.")}
      </p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>{t("deleteAccountPage.step1", "Sign in to Kya & Co. — in the app, or at app.thekyaproject.com.")}</li>
        <li>{t("deleteAccountPage.step2", "On Home, tap the settings (gear) icon in the top right.")}</li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.step3"
            defaults="Scroll to the bottom of the Account screen and tap <b>Delete account</b>."
            components={{ b }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.step4"
            defaults="Type <b>DELETE</b> to confirm, then tap <b>Permanently delete my account</b>."
            components={{ b }}
          />
        </li>
      </ol>
      <p>
        {t("deleteAccountPage.noWaiting", "There is no waiting period and no recovery step. Everything listed under \"What gets deleted\" is removed as soon as you confirm, and you are signed out.")}
      </p>
      <p>
        <Trans
          i18nKey="deleteAccountPage.cantSignIn"
          defaults={'If you can\'t sign in, email <mail>{{email}}</mail> from the address registered to the account, with the subject "Delete my account". We will confirm the request and complete the deletion within 30 days.'}
          values={email}
          components={{ mail }}
        />
      </p>

      <LegalHeading>{t("deleteAccountPage.memberHeading", "If you have a Flock membership")}</LegalHeading>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <Trans
            i18nKey="deleteAccountPage.memberWebsite"
            defaults="<b>You joined on our website.</b> Deleting your account cancels your membership right away, and you won't be charged again. We don't refund the time you have left, except where our <terms>Terms of service</terms> say we do."
            components={{ b, terms: <LegalLink to="/terms" /> }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.memberStore"
            defaults="<b>You joined through Apple or Google.</b> We can't cancel it for you, and deleting your account doesn't stop the charges. Cancel it first, in your iPhone's Settings or in Google Play."
            components={{ b }}
          />
        </li>
      </ul>

      <LegalHeading id="delete-some-data">{t("deleteAccountPage.someHeading", "Delete some of your data and keep your account")}</LegalHeading>
      <p>{t("deleteAccountPage.someIntro", "You can delete these in the Kya & Co. app at any time:")}</p>
      <ul className="list-disc space-y-1 pl-5">
        <li><Trans i18nKey="deleteAccountPage.someBird" defaults="<b>A bird, and everything logged for it.</b> Open the bird's page, scroll to the bottom, and tap <b>Delete [your bird's name]</b>." components={{ b }} /></li>
        <li><Trans i18nKey="deleteAccountPage.someJournal" defaults="<b>A journal entry.</b> On the bird's page, tap <b>Journal</b>, open the entry, tap <b>Edit</b>, then tap <b>Delete entry</b>." components={{ b }} /></li>
        <li><Trans i18nKey="deleteAccountPage.someWeight" defaults="<b>A weight.</b> On the bird's page, tap <b>Weight</b>, tap the weight in the history, then tap <b>Delete</b>." components={{ b }} /></li>
        <li><Trans i18nKey="deleteAccountPage.someCheck" defaults="<b>A health check.</b> Tap <b>Health</b>, open the check, then tap <b>Delete this check</b>." components={{ b }} /></li>
        <li><Trans i18nKey="deleteAccountPage.someClip" defaults="<b>A video clip in a care plan.</b> On the bird's page, tap <b>Care plan</b>, then <b>Tips</b>. Tap <b>Edit</b> next to the clip, then <b>Remove</b>. The clip of your bird's normal behavior is under <b>Health</b> instead." components={{ b }} /></li>
        <li><Trans i18nKey="deleteAccountPage.someSit" defaults="<b>A sit.</b> Tap <b>Sits</b>. For a current or upcoming sit, tap <b>Edit sit</b>, then <b>Delete sit</b>. For a past sit, open it and tap <b>Delete this sit</b>. Health checks and weights logged during the sit stay with your bird." components={{ b }} /></li>
        <li><Trans i18nKey="deleteAccountPage.someContacts" defaults="<b>Your saved emergency contacts.</b> On Home, tap the settings (gear) icon, then <b>Emergency info</b>. Tap a contact, clear the details, and tap <b>Save</b>." components={{ b }} /></li>
      </ul>
      <p>{t("deleteAccountPage.someOwner", "Only a bird's owner can delete its journal entries, weights and health checks.")}</p>
      <p>{t("deleteAccountPage.somePhotos", "This covers photos and PDFs too. When you remove or replace one, or delete what it's attached to, it disappears from the app right away. We then erase the file from our storage within a few days, unless something else in the app still uses it. If you delete a whole bird, its files are erased right away.")}</p>
      <p>
        <Trans
          i18nKey="deleteAccountPage.someEmail"
          defaults={'To have anything else deleted, email <mail>{{email}}</mail> from the address registered to your account, with the subject "Delete some of my data", and tell us what you\'d like removed. We\'ll confirm your request and complete it within 30 days.'}
          values={email}
          components={{ mail }}
        />
      </p>
      <p>{t("deleteAccountPage.someKeep", "Deleted records may stay in our encrypted daily backups for up to seven days. We keep gift payment records because we need them for our tax and accounting records.")}</p>

      <LegalHeading>{t("deleteAccountPage.whatHeading", "What gets deleted")}</LegalHeading>
      <p>{t("deleteAccountPage.whatIntro", "Deleting your account permanently removes:")}</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>{t("deleteAccountPage.whatSignIn", "Your sign-in and every active session.")}</li>
        <li>{t("deleteAccountPage.whatProfile", "Your profile — name, email address, language, and onboarding state.")}</li>
        <li>{t("deleteAccountPage.whatBirds", "Every bird you own, and everything attached to it: care plans and routine tasks, journal entries and their PDF attachments, weight history, daily care logs, health checks, emergency contacts, and moments.")}</li>
        <li>{t("deleteAccountPage.whatSits", "Sits you created, including sitter checklists, completed tasks, and the sitter links themselves — any link you shared stops working immediately.")}</li>
        <li>{t("deleteAccountPage.whatHousehold", "Household access you granted: invitations you sent, each member's permissions, and their access to your birds.")}</li>
        <li>{t("deleteAccountPage.whatDefaults", "Your saved emergency contact defaults, and your archive of past birds.")}</li>
        <li>{t("deleteAccountPage.whatPush", "Push-notification subscriptions and your notification and email history.")}</li>
        <li>{t("deleteAccountPage.whatFiles", "Every file you uploaded — bird photos, journal photos, health-check photos and PDF attachments — together with any care-plan video clips held by our video provider.")}</li>
        <li>{t("deleteAccountPage.whatFlock", "Everything you shared in the Flock, our community: your profile, posts, comments, photos, reactions, votes, and journeys and their clips. This includes posts and comments you had already deleted.")}</li>
        <li>{t("deleteAccountPage.whatAnalytics", "The analytics and error reports our analytics provider holds about your account.")}</li>
      </ul>

      <LegalHeading>{t("deleteAccountPage.keepHeading", "What we keep, and for how long")}</LegalHeading>
      <p>
        {t("deleteAccountPage.keepIntro", "Some records outlive the deletion:")}
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <Trans
            i18nKey="deleteAccountPage.keepBackups"
            defaults="<b>Encrypted database backups.</b> Your written records — birds, care plans, logs, journal entries — may remain in our encrypted daily backups for up to seven days after deletion, and then roll off permanently. Those backups exist only to recover from an outage; they are never used to bring back a deleted account. Your uploaded files work differently: photos, video clips and PDF attachments are removed from storage straight away, and are not part of those backups at all."
            components={{ b }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.keepEmailRecord"
            defaults="<b>Email contact record.</b> When you sign up, our email provider keeps a contact record with your email address, name and how you found us, whether or not you opted in to marketing. It is not removed by deleting your account. The unsubscribe link in our marketing emails stops those emails. To have the record deleted, email <mail>{{email}}</mail> and we will delete it for you."
            values={email}
            components={{ b, mail }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.keepPayments"
            defaults="<b>Membership payment records.</b> Stripe, our payment provider, keeps the record of what you paid on our website, because it's needed for tax and accounting. If you joined through Apple or Google, they keep their own record, and so does RevenueCat, which connects store purchases to our app."
            components={{ b }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.keepGifts"
            defaults="<b>Gift payment records.</b> If you bought or received a gift membership, we and Stripe, our payment provider, keep the record of that purchase, because we need it for our tax and accounting records. It can include the buyer's name and email address, and the recipient's name, email address, and gift message."
            components={{ b }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.keepWaitlist"
            defaults="<b>Waitlist sign-up.</b> If you joined our waitlist, your answers stay until you ask us to delete them. Email <mail>{{email}}</mail> and we'll do that for you."
            values={email}
            components={{ b, mail }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.keepPlaces"
            defaults="<b>Chapter events you created and places you suggested.</b> They stay for your chapter, without your name. We take out any online meeting link you added."
            components={{ b }}
          />
        </li>
        <li>
          <Trans
            i18nKey="deleteAccountPage.keepStanding"
            defaults="<b>If we ever paused or removed you from the Flock.</b> We keep the dates, what we did, and which admin did it, without your name. We erase the reasons and any notes. If you were removed, we also keep a coded version of your email address, so it can't be used to rejoin."
            components={{ b }}
          />
        </li>
      </ul>

      <LegalHeading>{t("deleteAccountPage.sharedHeading", "Content shared with others")}</LegalHeading>
      <p>
        {t("deleteAccountPage.sharedIntro", "Kya & Co. lets several people care for the same bird, so some of what you wrote may live in another person's account. We do not delete their records of their own bird's care, but your identity is removed from them.")}
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>{t("deleteAccountPage.sharedLogged", "Care you logged on someone else's bird — journal entries, weight readings, daily logs — stays with that bird's owner. Your name is removed, and the entry no longer points back to you.")}</li>
        <li>{t("deleteAccountPage.sharedSits", "If you were a caregiver or sitter on someone else's sit, the sit itself stays with its owner; your link to it is removed.")}</li>
        <li>{t("deleteAccountPage.sharedWithYou", "Birds that someone shared with you are not deleted. Your access ends immediately, and the bird and its full history stay with its owner.")}</li>
        <li>{t("deleteAccountPage.sharedTransferred", "A bird you transferred to someone else already belongs to them, and is not affected by deleting your account.")}</li>
      </ul>

      <LegalHeading>{t("deleteAccountPage.questionsHeading", "Questions")}</LegalHeading>
      <p>
        <Trans
          i18nKey="deleteAccountPage.questionsBody"
          defaults="Email <mail>{{email}}</mail>. See also our <privacy>Privacy policy</privacy>."
          values={email}
          components={{ mail, privacy: <LegalLink to="/privacy" /> }}
        />
      </p>

      <LegalUpdated>{t("deleteAccountPage.lastUpdated", "Last updated: 1 January 2027.")}</LegalUpdated>
    </LegalPage>
  );
}
