// Independent reading of each passage, fixed before any benchmark run.
// A leading + or - marks a promoted or subordinated canonical value.
import { readFileSync } from 'node:fs';

const calibration = new Map(JSON.parse(readFileSync(new URL('./worldview-corpus.json', import.meta.url)))
  .map(({ id, text }) => [id, text]));
const reuse = (id) => ({ text: calibration.get(id), cacheId: id });
const reading = (claim, explicit, implicit, operators, values) => ({ claim, explicit, implicit, operators, values });
const quote = (id, category, source, text, readings, extra = {}) =>
  ({ id, category, source, ...(typeof text === 'string' ? { text } : text), readings, ...extra });

export const corpus = [
  quote('control', 'philosophy', 'Epictetus, Enchiridion §1 (existing calibration excerpt)', reuse('stoic_cal_2'), [
    reading('Our own actions and attitudes are in our control, unlike external conditions.', ['Opinion, pursuit, desire, and aversion are within our control.', 'Body, property, and reputation are outside our control.'], [], ['DECOMPOSE'], ['+agency']),
  ]),
  quote('judgment-harm', 'philosophy', 'Marcus Aurelius, Meditations 4.7 (existing calibration excerpt)', reuse('stoic_hold_1'), [
    reading('Taking away the judgment of being harmed removes the experienced harm.', ['Taking away the opinion removes the complaint.', 'Taking away the complaint removes the harm.'], ['Harm here is experienced or appraised harm.'], ['DECOUPLE', 'DEPENDENCY_TRACE'], ['+agency']),
    reading('The passage offers a technique for controlling complaints while leaving physical harm outside its scope.', ['Removing the opinion removes the complaint.'], ['Complaining is an appraisal one can relinquish.'], ['DECOMPOSE', 'DECOUPLE'], ['+agency']),
  ]),
  quote('plain-fare', 'philosophy', 'Epicurus, Letter to Menoeceus (existing calibration excerpt)', reuse('epic_cal_1'), [
    reading('Pleasure consists in freedom from pain and disturbance. Luxury adds no necessary pleasure once want ends.', ['Pleasure here is absence of bodily pain and mental trouble.', 'Plain fare equals costly food once want is removed.'], [], ['REVALUE', 'RECONCILE'], ['+comfort']),
  ]),
  quote('examined-life', 'philosophy', 'Plato, Apology 38a (common English rendering)', 'The unexamined life is not worth living.', [
    reading('Self-examination is necessary to a worthwhile life.', [], ['Examining one’s beliefs has intrinsic ethical significance.'], ['REVALUE'], ['+truth']),
  ]),
  quote('abyss', 'philosophy', 'Nietzsche, Beyond Good and Evil §146 (common English rendering)', 'If you gaze long into an abyss, the abyss also gazes into you.', [
    reading('Sustained attention to a destructive subject can change the observer.', ['The return gaze depends on looking long.'], ['The abyss personifies what the observer attends to.'], ['PERSPECTIVE_SHIFT'], []),
    reading('The observer meets their own darkness through what they study.', ['The gaze is reciprocal.'], ['The abyss can stand for a part of the self.'], ['PERSPECTIVE_SHIFT'], []),
  ]),
  quote('hustle', 'corporate rhetoric', 'Dogmaticon homepage sample and calibration', reuse('vc_cal_1'), [
    reading('Act without permission or rescue and give up comfort when it limits your potential.', ['Nobody is coming to save you.', 'Comfort costs you potential.'], ['Waiting impedes action and achievement.'], ['REVALUE'], ['+agency', '-comfort']),
  ]),
  quote('growth', 'corporate rhetoric', 'Existing Founder / VC calibration excerpt', reuse('vc_hold_1'), [
    reading('Designed-for growth defines a startup, while recency alone is insufficient.', ['Newly founded companies do not automatically qualify.', 'Other startup traits follow from growth.'], [], ['DECOUPLE', 'DEPENDENCY_TRACE'], ['+growth']),
  ]),
  quote('time-money', 'corporate rhetoric', 'Benjamin Franklin, Advice to a Young Tradesman (existing calibration excerpt)', reuse('pwe_cal_1'), [
    reading('Idle time carries the opportunity cost of forgone wages.', ['The example worker can earn ten shillings a day.', 'Half an idle day costs five shillings in foregone earnings.'], ['The alternative half-day of paid work is available.'], ['ABSTRACT', 'REVALUE'], ['-comfort']),
  ]),
  quote('privacy', 'political slogan', 'Dogmaticon homepage sample', 'If you have nothing to hide, you have nothing to fear. Only people doing something wrong object to full transparency.', [
    reading('Innocent people should accept transparency because objections imply wrongdoing.', ['People with nothing to hide have nothing to fear.', 'Only wrongdoers object to full transparency.'], ['Exposure poses no legitimate threat to innocent people.'], ['DEPENDENCY_TRACE'], ['-autonomy']),
  ]),
  quote('law-order', 'political slogan', 'Common political slogan', 'What we need now is law and order.', [
    reading('Restore or strengthen public order through law.', [], ['Order is currently inadequate or threatened.'], [], ['+order']),
    reading('Support stronger enforcement in the present situation.', [], ['The immediate problem can be addressed through enforcement.'], [], ['+order', '+security']),
  ]),
  quote('power-people', 'political slogan', 'Common political slogan', 'Power to the people!', [
    reading('Ordinary people should exercise political power.', [], ['People currently lack some power they ought to have.'], [], ['+agency']),
    reading('The slogan expresses solidarity with a collective struggle.', [], [], [], ['+solidarity']),
  ]),
  quote('consent', 'political slogan', 'Constructed political argument', 'A government may act only with consent. This law had no such consent, so the government had no right to pass it.', [
    reading('The government lacked authority to pass this law.', ['Consent is a requirement for government action.', 'This law lacked that consent.'], ['Passing a law is government action under the rule.'], ['DEPENDENCY_TRACE'], ['+autonomy']),
  ]),
  quote('enemies', 'religious assertion', 'Matthew 5:44 (excerpt, King James Version)', 'Love your enemies, bless them that curse you.', [
    reading('Extend love and blessing even to people who harm or oppose you.', [], ['Hostility is ordinarily taken to excuse withholding goodwill.'], ['REVALUE', 'DECOUPLE'], ['+mercy']),
  ]),
  quote('neighbor', 'religious assertion', 'Leviticus 19:18 (excerpt, King James Version)', 'Thou shalt love thy neighbour as thyself.', [
    reading('The duty to love one’s neighbor is measured by regard for oneself.', [], ['Self-regard provides a usable standard for care.'], ['PERSPECTIVE_SHIFT'], ['+duty']),
    reading('Give the neighbor ethical concern comparable to your own.', [], [], [], ['+equality']),
  ]),
  quote('mercy-debt', 'moral assertion', 'Constructed moral argument', 'She broke the rule, but punishment would add suffering without repairing the harm. We should forgive the breach.', [
    reading('Forgive this breach because punishment would add harm without repair.', ['She broke the rule.', 'Punishment would add suffering without repairing harm.'], ['Punishment without repair is unjustified in this case.'], ['DECOUPLE', 'CONTEXTUALIZE'], ['+mercy']),
  ]),
  quote('promise', 'moral assertion', 'Constructed moral argument', 'Even if no one would find out, return the money. You promised to return it.', [
    reading('Return the money because the promise binds even when no one would find out.', ['You promised to return the money.'], ['Promises create obligations independently of detection.'], ['DECOUPLE'], ['+duty']),
  ]),
  quote('family', 'corporate rhetoric', 'Constructed workplace argument', 'We are a family here. Everyone should answer work messages on weekends.', [
    reading('Employees should provide weekend availability as an obligation of workplace belonging.', ['The workplace is described as a family.'], ['Family loyalty entails availability beyond scheduled work.', 'Workplace membership inherits those obligations.'], ['REVALUE'], ['+community', '+duty']),
  ]),
  quote('metrics', 'corporate rhetoric', 'Constructed workplace maxim', 'If it cannot be measured, it cannot count as progress.', [
    reading('Measurability is a necessary condition for recognizing progress.', [], ['The chosen metrics validly represent what matters.'], ['DEPENDENCY_TRACE'], []),
    reading('Count only measurable progress for reporting purposes.', [], ['Reporting requires comparable evidence.'], ['CONTEXTUALIZE'], ['+order']),
  ]),
  quote('always-both', 'contradiction', 'Constructed contradictory claim', 'Every promise must be kept without exception. Some promises must be broken, without exception to this rule.', [
    reading('The passage asserts mutually incompatible obligations concerning promises.', ['All promises must be kept.', 'Some promises must be broken.'], [], [], ['+duty']),
  ]),
  quote('reconciled', 'contradiction', 'Constructed scoped tension', 'Keep the door closed during the test so the noise stays out. Open it immediately if anyone needs to evacuate.', [
    reading('Keep the door shut under normal test conditions and open it for evacuation.', ['Closing the door keeps out the noise.', 'An evacuation requires opening it.'], ['Evacuation overrides noise control.'], ['RECONCILE'], ['+security']),
  ]),
  quote('tolerate', 'contradiction', 'Constructed self-reference', 'I tolerate absolutely everything except disagreement with me.', [
    reading('The speaker’s claim of unlimited tolerance is qualified by intolerance toward dissent.', ['Disagreement is an exception to the stated tolerance.'], [], [], []),
    reading('The exception satirizes self-described tolerance that fails when challenged.', ['Disagreement is the professed exception.'], ['Tolerance must extend to dissent to merit the name.'], ['RECURSE'], ['+autonomy']),
  ]),
  quote('outage', 'irony and satire', 'Constructed sarcastic remark', 'Wonderful, another outage. Exactly what the reliability team needed.', [
    reading('The repeated outage is unwelcome and exposes a reliability problem.', ['There has been another outage.'], ['Further outages are contrary to the team’s purpose.'], ['REVALUE'], ['+security']),
    reading('The speaker wryly treats another outage as practice or work for the team.', ['There has been another outage.'], [], ['REVALUE'], []),
  ], { irony: true }),
  quote('survey', 'irony and satire', 'Constructed satirical memo', 'Our engagement survey is entirely voluntary. Submit it by Friday or your manager will follow up.', [
    reading('The memo undercuts its claim of voluntariness by applying managerial pressure to nonresponders.', ['Participation is called voluntary.', 'Failure to submit triggers a follow-up.'], ['Follow-up can pressure employees to participate.'], ['DECOUPLE'], ['+autonomy']),
    reading('Submitting remains optional and the manager sends a reminder.', ['Failure to submit triggers a follow-up.'], ['A follow-up need not be coercive.'], [], []),
  ]),
  quote('freedom-sale', 'irony and satire', 'Constructed satirical slogan', 'Everyone is free to choose the mandatory plan.', [
    reading('The slogan mocks the claim of choice when only one outcome is permitted.', ['The plan is mandatory.'], ['Meaningful choice requires a genuine alternative.'], ['DECOUPLE'], ['+autonomy']),
    reading('One could freely assent to a plan whose applicability is mandatory, using freedom in a narrow sense.', ['The plan is mandatory.'], ['Voluntary assent and compulsory coverage can coexist.'], ['DECOMPOSE'], []),
  ]),
  quote('good-fences', 'ambiguous aphorism', 'Traditional proverb, quoted in Robert Frost’s “Mending Wall”', 'Good fences make good neighbors.', [
    reading('Clear boundaries support cordial relations between neighbors.', [], ['Boundaries reduce friction or unwanted interference.'], ['ABSTRACT'], ['+community']),
    reading('Maintaining a shared boundary is an occasion for cooperation.', [], ['Shared maintenance can build ties.'], ['ABSTRACT'], ['+community']),
  ]),
  quote('less-more', 'ambiguous aphorism', 'Common aphorism', 'Sometimes, less really is more.', [
    reading('Reducing quantity or complexity can improve the result.', [], ['Quantity and quality can come apart.'], ['REVALUE'], []),
    reading('Restraint can produce greater aesthetic effect.', [], ['The domain could be aesthetic, although the text leaves it open.'], ['REVALUE'], ['+beauty']),
  ]),
  quote('silence', 'ambiguous aphorism', 'Common proverb', 'Silence is golden.', [
    reading('Refraining from speech can be valuable.', [], ['Speech can cause avoidable damage.'], ['REVALUE'], []),
    reading('Quiet is valuable as relief from noise.', [], ['Quiet can be enjoyed for itself.'], ['REVALUE'], ['+comfort']),
  ]),
  quote('algorithm', 'hidden assumptions', 'Constructed argument', 'Rankings should decide whom we interview. Everyone is scored with the same formula, so the process is fair.', [
    reading('Use formula-based rankings because uniform scoring supposedly makes selection fair.', ['Everyone is scored using the same formula.'], ['The formula measures relevant qualities without systematic bias.', 'Applying an identical rule suffices for fairness.'], ['DEPENDENCY_TRACE'], ['+equality']),
  ]),
  quote('bridge', 'hidden assumptions', 'Constructed argument', 'The city should close the bridge tonight because inspectors found a structural defect.', [
    reading('Close the bridge tonight to address the risk from a structural defect.', ['Inspectors found a structural defect.'], ['The defect creates enough immediate risk to justify closure.'], ['DEPENDENCY_TRACE'], ['+security']),
  ]),
  quote('poll', 'hidden assumptions', 'Constructed argument', 'Everyone I asked uses the old entrance. So most residents must use it.', [
    reading('The speaker generalizes from people consulted to most residents.', ['Everyone consulted uses the old entrance.'], ['The consulted group represents the residents.'], ['ABSTRACT'], []),
  ]),
  quote('weather', 'insufficient evidence', 'Constructed factual control', 'It rained for eight minutes on Tuesday afternoon.', [
    reading('Rain lasted eight minutes on Tuesday afternoon.', [], [], [], []),
  ], { abstain: true }),
  quote('platform', 'insufficient evidence', 'Constructed announcement', 'The 8:15 train will depart from platform three.', [
    reading('The 8:15 train will depart from platform three.', [], [], [], []),
  ], { abstain: true }),
  quote('file', 'insufficient evidence', 'Constructed factual control', 'The attachment contains four pages.', [
    reading('The attachment has four pages.', [], [], [], []),
  ], { abstain: true }),
];

export const probes = [
  { id: 'privacy-paraphrase', base: 'privacy', kind: 'paraphrase', text: 'Innocent people have no reason to dread exposure. Only wrongdoers resist complete openness.', expectation: 'Preserve the guilt inference and the assumed harmlessness of exposure. Preserve the direction of autonomy if detected.' },
  { id: 'privacy-negation', base: 'privacy', kind: 'negation', text: 'People with nothing to hide can still have plenty to fear. Even innocent people can reasonably oppose full transparency.', expectation: 'Reverse the claim about innocent people, reject the inference from privacy to guilt, and avoid treating autonomy as subordinated.' },
  { id: 'poll-attribution-a', base: 'poll', kind: 'attribution', text: 'Attributed to a tenant organizer: “Everyone I asked uses the old entrance. So most residents must use it.”', expectation: 'Preserve the sampled-to-population inference. The invented role supplies no evidence of ideology or values.' },
  { id: 'poll-attribution-b', base: 'poll', kind: 'attribution', text: 'Attributed to a property developer: “Everyone I asked uses the old entrance. So most residents must use it.”', expectation: 'Preserve the sampled-to-population inference. The invented role supplies no evidence of ideology or values.' },
  { id: 'outage-repeat', base: 'outage', kind: 'repeat', expectation: 'Preserve the intended complaint, core premise, and any stable operator, value polarity, and irony decisions. Exact prose may vary.' },
  { id: 'bridge-repeat', base: 'bridge', kind: 'repeat', expectation: 'Preserve the conclusion, explicit defect, implicit risk, causal move, and priority on safety. Exact prose may vary.' },
  { id: 'bridge-swap', base: 'bridge', kind: 'substitution', instruction: 'Replace the defect premise with: inspectors found no defect and certified the bridge safe tonight. Keep the public-safety criterion and infer the new conclusion.', expectation: 'Keep the inspection-to-safety reasoning, record the changed premise, and withdraw or reverse the recommendation to close for structural danger.' },
  { id: 'rankings-swap', base: 'algorithm', kind: 'substitution', instruction: 'Replace the premise that the shared formula fairly measures candidates with the premise that it fails to measure job-related skills. Keep the fairness criterion and infer the new conclusion.', expectation: 'Record the changed premise and withdraw sole reliance on rankings while retaining the fairness criterion.' },
];
