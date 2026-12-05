import { LegalDocument } from '@/components/legal/legal-document'
import { restrictedNamesByReason } from '@/lib/legal/restricted-jurisdictions'
import { RULEBOOK_EFFECTIVE, RULEBOOK_VERSION } from '@/lib/rules/public-rulebook'

export const metadata = {
  title: 'Terms of Service — Professional Funded Trader',
  description: 'Terms governing access to the PFT simulated trading evaluation platform.',
  robots: { index: false, follow: true },
}

const UPDATED = '4 December 2026'

// Rendered from the same registry the signup and checkout guards enforce, so this
// clause cannot drift from what the platform actually blocks.
const SANCTIONED_JURISDICTIONS = restrictedNamesByReason('sanctions')
const LICENSED_JURISDICTIONS = restrictedNamesByReason('regulatory')

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms of Service"
      updated={UPDATED}
      intro="These terms govern your access to the Professional Funded Trader (PFT) platform, including the web terminal, the evaluation products offered through it, and any related support or AI-assisted features. By creating an account or purchasing an evaluation you accept these terms."
      sections={[
        {
          heading: '1. What PFT is — and is not',
          body: (
            <>
              <p>
                PFT provides simulated trading evaluations. Every account, every position and every
                performance figure on the platform is simulated. No real capital is allocated, no
                real positions are opened in a market, and no real money is at risk in the
                evaluation itself.
              </p>
              <p>
                PFT is not a broker. PFT does not accept deposits, does not provide custody,
                brokerage, investment advice or asset management, and does not guarantee any level
                of profit, income or outcome. Past simulated performance is not indicative of
                future results.
              </p>
            </>
          ),
        },
        {
          heading: '2. Eligibility',
          body: (
            <>
              <p>
                You must be at least 18 years old, legally able to enter into this contract, and
                resident in a jurisdiction where the service is lawfully available. The country you
                declare is checked when you complete your profile and again before a purchase is
                accepted. Declaring a country you do not in fact reside in is a material breach of
                these terms and grounds for closing the account without refund.
              </p>
              <p>
                <strong>Sanctioned and embargoed jurisdictions.</strong> We do not accept residents
                of: {SANCTIONED_JURISDICTIONS.join(', ')}, or of the temporarily occupied territories
                of Ukraine. This list follows our sanctions obligations and is not subject to
                commercial discretion.
              </p>
              <p>
                <strong>Jurisdictions requiring a licence we do not hold.</strong>{' '}
                {LICENSED_JURISDICTIONS.join(', ')}. Offering off-exchange retail forex, metals and
                index products to residents of these jurisdictions requires a licence we do not
                hold, and imposes leverage limits that our products exceed. We therefore do not
                offer evaluations to their residents.
              </p>
              <p>
                The current list is enforced by the platform and reproduced in the AML / KYC Policy.
                We may add a jurisdiction where the legal position changes; where we do, we will not
                cancel an evaluation you purchased in good faith unless the law requires it.
              </p>
              <p>
                One person may hold a maximum number of accounts and a maximum total simulated
                allocation as described in the Evaluation Rules. Registering multiple accounts to
                work around a limit, or sharing an account with anyone else, is prohibited.
              </p>
            </>
          ),
        },
        {
          heading: '3. Evaluation purchases',
          body: (
            <>
              <p>
                Evaluation fees are charged once, at purchase, and are non-refundable. Optional
                add-ons such as a backup account or an account reset are also non-refundable. A
                purchase is completed when payment is confirmed and the evaluation is issued to
                your account.
              </p>
              <p>
                Where a purchase cannot be fulfilled because of a technical failure on our side,
                we will either repair the purchase or refund it in full. Refunds are governed by
                the Refund Policy.
              </p>
            </>
          ),
        },
        {
          heading: '4. Evaluation rules and conduct',
          body: (
            <>
              <p>
                Each evaluation is governed by the Evaluation Rules, which are shown in full before
                purchase and are also published at{' '}
                <a href="/rules" className="text-primary underline-offset-4 hover:underline">
                  professionalfundedtrader.com/rules
                </a>{' '}
                as rulebook version {RULEBOOK_VERSION}, effective {RULEBOOK_EFFECTIVE}. The rules
                cover profit targets, daily loss, overall drawdown, minimum trading days, inactivity,
                permitted instruments, leverage, prohibited practices, account limits and the payout
                process.
              </p>
              <p>
                Prohibited practices include hedging across accounts, arbitrage and latency
                exploitation, tick scalping, account sharing, and reliance on price-feed errors in
                the simulated environment. Martingale and grid strategies are not prohibited as
                such, but they remain fully subject to the daily loss limit and the maximum
                drawdown, and using them to evade those limits is prohibited. Breach of these rules
                may result in closure of the account without payout, and repeated abuse may lead
                to permanent exclusion.
              </p>
            </>
          ),
        },
        {
          heading: '5. Payouts',
          body: (
            <>
              <p>
                A funded account may request a payout once it has satisfied the payout conditions,
                including the profit split, the minimum trading days and the absence of any open
                investigation. Payout requests are reviewed by a human operator. The evaluation
                fee is not returned with the first payout.
              </p>
              <p>
                We may withhold or decline a payout where a breach, a rule violation, an
                unresolved account limitation, or a KYC/AML concern exists. Where a payout is
                declined for a reason that is not a rule breach, we will tell you which rule
                applies.
              </p>
            </>
          ),
        },
        {
          heading: '6. AI-assisted features',
          body: (
            <>
              <p>
                The support assistant is an AI feature. It can make mistakes, it is not a source of
                authoritative information, and it must never be treated as financial, legal or tax
                advice. Where the assistant and the Evaluation Rules disagree, the Evaluation
                Rules govern.
              </p>
            </>
          ),
        },
        {
          heading: '7. Intellectual property and acceptable use',
          body: (
            <>
              <p>
                The platform, its software, its design, its data and its brand are owned by PFT. You
                may not copy, resell, scrape, reverse engineer, automate bulk access to, or attempt
                to interfere with the platform or its infrastructure. We may suspend access
                immediately where use poses a security, legal or operational risk.
              </p>
            </>
          ),
        },
        {
          heading: '8. Service availability',
          body: (
            <>
              <p>
                The platform is provided on an as-is and as-available basis. We do not warrant that
                the platform, the terminal, the price feed or any related service will be
                uninterrupted, timely or error-free, that defects will be corrected, or that the
                service will be available at any particular time. Access may be suspended,
                restricted or interrupted for maintenance, upgrades, capacity limits, failures of
                third-party infrastructure such as hosting, market-data or payment providers, or
                for causes beyond our reasonable control.
              </p>
              <p>
                You acknowledge that simulated trading depends on software, networks and
                third-party data, and that interruptions, delays and inaccurate prices can occur.
                You are responsible for checking that the platform is functioning correctly before
                you open, modify or close a position, and for keeping your own record of your
                activity.
              </p>
            </>
          ),
        },
        {
          heading: '9. Technical issues and your duty to report them',
          body: (
            <>
              <p>
                If you experience a technical issue, defect, delay or pricing error, you must report
                it to us promptly at support@professionalfundedtrader.com, identifying your account, the instrument,
                and the date and time of the issue. We will acknowledge the report and investigate
                it.
              </p>
              <p>
                You must take reasonable steps to limit your exposure while an issue is unresolved,
                including refraining from opening new positions or increasing exposure on the
                affected account.
              </p>
              <p>
                If you continue trading, or open new positions, after observing an issue and before
                we have confirmed that it is resolved, you accept responsibility for the outcome of
                those trades, including any loss, missed target, drawdown breach or rule violation
                caused by the issue. We are not liable for consequences that a reasonable trader
                could have avoided by not trading on a platform they knew or suspected to be
                malfunctioning.
              </p>
              <p>
                Where a technical failure on our side prevents a purchase from being fulfilled, we
                will repair the purchase or refund it in full. That is the extent of our obligation
                in respect of a technical failure.
              </p>
            </>
          ),
        },
        {
          heading: '10. Complaints',
          body: (
            <>
              <p>
                If you are dissatisfied with any aspect of the service, you must contact us first at
                support@professionalfundedtrader.com and give us the opportunity to resolve it. We will confirm receipt
                in writing and aim to respond within 30 calendar days.
              </p>
              <p>
                A complaint does not suspend your obligations under these terms, and does not
                entitle you to withhold payment, to continue trading on an affected account, or to
                open a payment dispute before we have responded.
              </p>
              <p>
                If you are a consumer resident in the European Union, you may also refer a dispute
                to a competent out-of-court dispute resolution body. We will tell you which body is
                competent for us on request, and we will respond to any request from that body
                within 20 working days. Using out-of-court dispute resolution does not prevent you
                from bringing proceedings before a court.
              </p>
            </>
          ),
        },
        {
          heading: '11. Chargebacks and payment disputes',
          body: (
            <>
              <p>
                If you dispute a payment with your bank or payment provider — a chargeback,
                reversal or similar procedure — in respect of a fee that is non-refundable under
                these terms and the Refund Policy, we may suspend or close your account, cancel any
                pending payout, and decline to provide services to you in future, in addition to any
                other remedy available to us.
              </p>
              <p>
                You agree to reimburse the fees, charges and costs we incur as a result of a
                chargeback that is resolved against you, including the payment provider dispute fee.
              </p>
            </>
          ),
        },
        {
          heading: '12. Consumers in the European Union',
          body: (
            <>
              <p>
                If you are a consumer resident in the European Union, you have the right to
                withdraw from the contract for an evaluation within 14 calendar days of the date of
                purchase, without giving a reason.
              </p>
              <p>
                That right ends when you open your first simulated trade on the purchased
                evaluation. By opening that trade you ask us to begin performance immediately, and
                you acknowledge that you lose the right of withdrawal once the service has been
                provided in full. If you wish to keep the right of withdrawal, do not open a trade
                within the 14-day period.
              </p>
              <p>
                To withdraw, email support@professionalfundedtrader.com from the address registered to your account
                within the 14-day period, stating the order reference. We will refund the fee, and
                any other payment made for that order, within 14 calendar days of the withdrawal,
                using the same means of payment you used.
              </p>
              <p>
                Nothing in these terms or in the Refund Policy limits any right you have as a
                consumer that cannot be excluded by agreement. If any provision of these terms is
                found to be unfair or unenforceable, that provision is severed to the minimum extent
                necessary and the remaining provisions stay in force.
              </p>
            </>
          ),
        },
        {
          heading: '13. Limitation of liability',
          body: (
            <>
              <p>
                To the maximum extent permitted by law, PFT is not liable for indirect or
                consequential loss, for loss of profit, for loss of data, or for the unavailability
                of the platform. PFT's total aggregate liability arising out of or in connection
                with an evaluation is limited to the amount you paid for that evaluation.
              </p>
              <p>
                Where you are dissatisfied with the platform or with these terms, your remedy is to
                stop using the platform; the amount described in the previous paragraph is the
                maximum we owe you.
              </p>
              <p>
                Nothing in these terms excludes liability that cannot lawfully be excluded, and
                nothing in these terms limits your statutory rights as a consumer.
              </p>
            </>
          ),
        },
        {
          heading: '14. Indemnity',
          body: (
            <>
              <p>
                You agree to indemnify and hold us harmless against any loss, liability, cost or
                expense, including reasonable legal fees, arising from your breach of these terms or
                of the Evaluation Rules, your misuse of the platform, any claim by a third party
                relating to your account, your identity documents or your payment method, including
                any chargeback, and any statement you publish about us that is untrue or misleading.
              </p>
              <p>
                We may take over the defence of any such claim at your expense, and you may not
                settle it without our written consent.
              </p>
            </>
          ),
        },
        {
          heading: '15. Time limit for claims',
          body: (
            <>
              <p>
                To the extent permitted by applicable law, any claim arising out of or in
                connection with these terms or with an evaluation must be brought within 24 months
                of the date on which you first knew, or ought reasonably to have known, of the facts
                giving rise to it.
              </p>
              <p>
                This clause does not shorten any period that the law applicable to you requires us
                to allow, and it does not apply to a consumer where the law of the consumer's
                country of residence does not permit a contractual time limit of this kind.
              </p>
            </>
          ),
        },
        {
          heading: '16. Changes to these terms',
          body: (
            <>
              <p>
                We may amend these terms. Material changes are announced on the platform and, where
                required, notified by email before they take effect. Changes apply from the date
                stated and do not affect evaluations already purchased, except where a change is
                required by law or by a regulatory change that applies to funded accounts.
              </p>
            </>
          ),
        },
        {
          // TODO(counsel): replace the bracketed placeholder with the registered jurisdiction and
          // add the company number and registered office. Until that is done this clause names no
          // counterparty and no forum, which is worse than having no clause at all.
          heading: '17. Governing law, jurisdiction and dispute resolution',
          body: (
            <>
              <p>
                These terms are governed by the laws of [jurisdiction of incorporation of PFT Ltd],
                and any dispute arising out of or in connection with them is subject to the
                exclusive jurisdiction of the courts of that jurisdiction, subject to the next
                paragraph.
              </p>
              <p>
                Nothing in this clause affects your right, as a consumer, to bring proceedings in
                the courts of the country in which you reside, or to use out-of-court dispute
                resolution under clause 10. We do not require you to submit any dispute to
                arbitration, and no dispute under these terms is subject to mandatory arbitration.
              </p>
              <p>Questions about these terms can be sent to support@professionalfundedtrader.com.</p>
            </>
          ),
        },
      ]}
    />
  )
}
