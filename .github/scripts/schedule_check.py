"""Read-only check of the fixed IqamaTime workflow list on main."""
import json
import os
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / 'workflows'
# Maximum lateness before one catch-up. Never replay a backlog of old slots.
GRACE = {'uptime': 15, 'mosque-prayers': 20, 'maintenance': 20,
         'backup': 30, 'mosque-events': 30, 'audit-dfw': 30}
PREDAWN = '47 4 * * *'


def latest_slot(name, now):
    config = yaml.safe_load((WORKFLOWS / (name + '.yml')).read_text())
    # PyYAML interprets unquoted "on" as True in YAML 1.1.
    triggers = config.get('on', config.get(True))
    if 'workflow_dispatch' not in triggers:
        raise ValueError('Manual dispatch missing for ' + name)
    slots = []
    for item in triggers['schedule']:
        zone = ZoneInfo(item.get('timezone', 'UTC'))
        local = now.astimezone(zone)
        cron = item['cron']
        minute, hours, dom, month, dow = cron.split()
        if dom != '*' or month != '*' or (dow != '*' and not dow.isdigit()):
            raise ValueError('Unsupported schedule for ' + name)
        # Only today's work. The Monday checks may recover through Tuesday.
        for days in range(2 if name in ('mosque-events', 'audit-dfw', 'uptime') else 1):
            day = local.date() - timedelta(days=days)
            if dow != '*' and int(dow) != day.isoweekday() % 7:
                continue
            for hour in range(24) if hours == '*' else map(int, hours.split(',')):
                due = datetime(day.year, day.month, day.day, hour, int(minute), tzinfo=zone)
                due = due.astimezone(timezone.utc)
                if due <= now:
                    slots.append((due, cron))
    return max(slots, default=None)


def decision(name, now, runs):
    slot = latest_slot(name, now)
    if not slot:
        return 'not due', None
    due, cron = slot
    # Uptime slots are ten minutes apart, so detect silence across slots.
    cutoff = now - timedelta(minutes=GRACE[name])
    if name == 'uptime':
        due = cutoff
    elif due > cutoff:
        return 'within grace period', None
    for run in runs:
        if run['head_branch'] != 'main':
            continue
        if run['status'] != 'completed':
            return 'already pending', None
        started = run.get('run_started_at') or run['created_at']
        if datetime.fromisoformat(started.replace('Z', '+00:00')) < due:
            continue
        event, result = run['event'], run['conclusion']
        # A late ordinary inspection cannot perform the predawn recovery.
        if cron == PREDAWN and run.get('display_title') not in (
            'Daily maintenance / ' + PREDAWN, 'Daily maintenance / predawn recovery'
        ):
            continue
        if event == 'schedule':
            return 'scheduled run ' + str(result), None
        if event == 'workflow_dispatch':
            return 'manual or recovery run ' + str(result), None
        if event == 'push' and result == 'success':
            return 'push covered the work, no timer confirmed', None
    return 'scheduled start overdue', 'predawn' if cron == PREDAWN else name


def api(path):
    return json.loads(subprocess.check_output(['gh', 'api', 'repos/{owner}/{repo}/actions/workflows/' + path]))


def check():
    now = datetime.now(timezone.utc)
    missed = []
    for name in GRACE:
        path = name + '.yml'
        if api(path)['state'] != 'active':
            print('::warning::' + name + ' is disabled. No recovery requested.')
            continue
        runs = api(path + '/runs?branch=main&per_page=30')['workflow_runs']
        message, target = decision(name, now, runs)
        scheduled = next((r for r in runs if r['event'] == 'schedule'), None)
        last = scheduled['created_at'] if scheduled else 'none in recent runs'
        print(f'{name}: {message}. Last scheduled start: {last}')
        if target:
            print('::warning::' + name + ' is overdue')
            missed.append(target)
    with open(os.environ['GITHUB_OUTPUT'], 'a') as output:
        print('missed=' + json.dumps(missed, separators=(',', ':')), file=output)


if __name__ == '__main__':
    check()
