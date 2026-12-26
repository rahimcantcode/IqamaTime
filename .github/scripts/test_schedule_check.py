import unittest
from datetime import datetime
from unittest.mock import patch
from schedule_check import check, decision, GRACE, latest_slot


def at(value):
    return datetime.fromisoformat(value + '+00:00')


def run(when, event='schedule', result='success', branch='main'):
    return dict(head_branch=branch, event=event, status='completed' if result else 'queued',
                conclusion=result, created_at=at(when).isoformat())


class ScheduleTests(unittest.TestCase):
    def test_all_configured_timers(self):
        for name in GRACE:
            self.assertIsNotNone(latest_slot(name, at('2026-12-28T20:00')))

    def test_dallas_dst_and_friday(self):
        for day, before, after in [('2027-03-14', '06:12', '08:12'), ('2027-11-07', '05:12', '09:12')]:
            self.assertEqual(latest_slot('mosque-prayers', at(day+'T07:20'))[0], at(day+'T'+before))
            self.assertEqual(latest_slot('mosque-prayers', at(day+'T11:20'))[0], at(day+'T'+after))
        self.assertEqual(latest_slot('mosque-prayers', at('2026-12-25T16:45'))[0], at('2026-12-25T16:10'))
        self.assertEqual(latest_slot('maintenance', at('2026-12-25T14:50'))[0], at('2026-12-25T14:07'))

    def test_utc_and_local_monday(self):
        now = at('2027-06-14T12:50')
        self.assertEqual(latest_slot('mosque-events', now)[0], at('2027-06-14T12:07'))
        self.assertEqual(latest_slot('audit-dfw', now)[0], at('2027-06-14T11:17'))
        self.assertIsNone(latest_slot('audit-dfw', at('2027-06-16T12:00')))

    def test_only_missed_starts(self):
        now = at('2026-12-26T10:00')
        for event, result in [('schedule', 'success'), ('schedule', 'failure'),
                              ('workflow_dispatch', 'failure'), ('push', 'success'), ('schedule', None)]:
            self.assertIsNone(decision('mosque-prayers', now, [run('2026-12-26T09:20', event, result)])[1])
        early = run('2026-12-26T06:14')
        other = run('2026-12-26T09:25', branch='test')
        self.assertEqual(decision('mosque-prayers', now, [other, early])[1], 'mosque-prayers')
        self.assertIsNone(decision('mosque-prayers', at('2026-12-26T09:30'), [early])[1])
        self.assertIsNone(decision('mosque-prayers', at('2026-12-26T06:05'), [])[1])

    def test_predawn_is_not_a_push_and_uptime_spans_slots(self):
        now = at('2026-12-26T11:10')
        self.assertEqual(decision('maintenance', now, [run('2026-12-26T11:00', 'push')])[1], 'predawn')
        prior = run('2026-12-26T11:00')
        prior['display_title'] = 'Daily maintenance / 30 0 * * *'
        self.assertEqual(decision('maintenance', now, [prior])[1], 'predawn')
        prior['display_title'] = 'Daily maintenance / 47 4 * * *'
        self.assertIsNone(decision('maintenance', now, [prior])[1])
        prior.update(event='workflow_dispatch', display_title='Daily maintenance / predawn recovery')
        self.assertIsNone(decision('maintenance', now, [prior])[1])
        self.assertIsNone(decision('uptime', now, [run('2026-12-26T10:56')])[1])
        self.assertEqual(decision('uptime', now, [run('2026-12-26T10:54')])[1], 'uptime')
        rerun = run('2026-12-25T13:00', 'push')
        rerun['run_started_at'] = at('2026-12-26T11:07').isoformat()
        self.assertIsNone(decision('uptime', now, [rerun])[1])

    @patch('sys.stdout')
    def test_disabled_workflows_excluded(self, _stdout):
        with patch('schedule_check.api', return_value={'state':'disabled_manually'}) as request, \
                patch('builtins.open', unittest.mock.mock_open()) as output, \
                patch.dict('os.environ', GITHUB_OUTPUT='mock'):
            check()
            self.assertEqual(request.call_count, len(GRACE))
            output().write.assert_any_call('missed=[]')
