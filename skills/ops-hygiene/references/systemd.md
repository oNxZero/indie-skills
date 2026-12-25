# systemd units and install

## Backup (daily)

`/etc/systemd/system/site-backup.service`

```ini
[Unit]
Description=Off-box encrypted backup of site data to R2
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
Environment=R2_ENV=/etc/backup/site.env
ExecStart=/usr/local/sbin/r2-backup
Nice=10
IOSchedulingClass=idle
```

`/etc/systemd/system/site-backup.timer`

```ini
[Unit]
Description=Daily site backup

[Timer]
OnCalendar=*-*-* 04:50:00
Persistent=true
RandomizedDelaySec=300

[Install]
WantedBy=timers.target
```

## Health alert (every 5 minutes)

```ini
# health-alert.service
[Unit]
Description=Change-only health alerts
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/health-alert

# health-alert.timer
[Unit]
Description=Run health alerts every 5 minutes
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
```

## Install

```bash
sudo install -m 0755 scripts/r2-backup.sh /usr/local/sbin/r2-backup
sudo install -m 0755 scripts/health-alert.sh /usr/local/sbin/health-alert
sudo install -m 0644 site-backup.service site-backup.timer health-alert.service health-alert.timer /etc/systemd/system/
sudo install -d -m 0700 /etc/backup
sudoedit /etc/backup/site.env            # chmod 600, root only
sudo systemctl daemon-reload
sudo systemctl enable --now site-backup.timer health-alert.timer
sudo systemctl start site-backup.service && journalctl -u site-backup.service -n 20 --no-pager
```

## SSH login alert

Add to `/etc/pam.d/sshd`:

```
session optional pam_exec.so /usr/local/sbin/ssh-alert
```

where `ssh-alert` posts `$PAM_USER` and `$PAM_RHOST` to the webhook when `$PAM_TYPE` is `open_session`.

## Restore

```bash
rclone copyto R2:my-backups/site/<object>.tar.gz.age ./b.tar.gz.age
age -d -i /path/to/private-key.txt -o b.tar.gz b.tar.gz.age
mkdir restore && tar -C restore -xzf b.tar.gz
```

## age key setup (once)

```bash
age-keygen -o backup-key.txt        # on your own machine, not the server
grep 'public key' backup-key.txt    # put this age1... value in BACKUP_AGE_RECIPIENT
```

Store `backup-key.txt` in the password manager. Without it the backups are unreadable, by design.
