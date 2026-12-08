/* ==========================================================================
   Shared Google Analytics 4 (GA4) Loader & Standardized Multi-Course Tracker
   Property: tbrinkley.github.io (Account: EDDI / 72005783)
   Measurement ID: G-73MT2SKH8F
   ========================================================================== */
(() => {
  const MEASUREMENT_ID = 'G-73MT2SKH8F';

  // Ignore local file:// and localhost previews so dev traffic does not skew GA4 stats
  const isLocalPreview =
    window.location.protocol === 'file:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = window.gtag || gtag;
  window.__ga4Enabled = !isLocalPreview;

  if (!isLocalPreview) {
    const existingGtag = document.querySelector(
      'script[src*="googletagmanager.com/gtag/js"]'
    );
    if (!existingGtag) {
      const gtagScript = document.createElement('script');
      gtagScript.async = true;
      gtagScript.src =
        'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
      (document.head || document.documentElement).appendChild(gtagScript);
    }

    window.gtag('js', new Date());
    window.gtag('config', MEASUREMENT_ID);
  }

  /**
   * Standardized Multi-Course GA4 Lab Tracker (Option A: Completion Only)
   * Strictly FERPA-safe: ONLY sends the 5 standardized Custom Dimensions
   * (plus numeric lab_score & integer time_spent on lab_complete ONLY).
   * Never transmits student names, emails, or student IDs.
   */
  window.createLabGa4Tracker = function createLabGa4Tracker(config) {
    const cfg = config || {};
    const courseName = String(cfg.courseName || 'CBIS');
    const labName = String(cfg.labName || document.title || 'Interactive Lab');
    let labMode = String(cfg.labMode || 'standard');
    const completeStorageKey = String(
      cfg.completeStorageKey ||
        'ga4_lab_complete_v1_' +
          labName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
    );

    let highestLevelNum =
      typeof cfg.initialLevelNumber === 'number' ? cfg.initialLevelNumber : 0;
    let highestLevelLabel = String(
      cfg.initialLevelLabel || 'Level ' + highestLevelNum
    );
    let certificateDownloaded = false;
    let completeSentInSession = false;
    const sentMilestones = new Set();

    // Active elapsed time tracker (pauses while tab is hidden)
    let activeElapsedMs = 0;
    let activeSegmentStart = document.hidden ? null : Date.now();

    function syncActiveElapsedTimer() {
      const now = Date.now();
      if (document.hidden) {
        if (activeSegmentStart !== null) {
          activeElapsedMs += Math.max(0, now - activeSegmentStart);
          activeSegmentStart = null;
        }
      } else if (activeSegmentStart === null) {
        activeSegmentStart = now;
      }
    }

    document.addEventListener('visibilitychange', syncActiveElapsedTimer);

    function getActiveElapsedSeconds() {
      let totalMs = activeElapsedMs;
      if (!document.hidden && activeSegmentStart !== null) {
        totalMs += Math.max(0, Date.now() - activeSegmentStart);
      }
      return Math.max(0, Math.round(totalMs / 1000));
    }

    function updateHighestLevel(levelInput) {
      if (levelInput === undefined || levelInput === null || levelInput === '') {
        return;
      }
      if (typeof levelInput === 'number' && Number.isFinite(levelInput)) {
        const rounded = Math.max(0, Math.floor(levelInput));
        if (rounded >= highestLevelNum) {
          highestLevelNum = rounded;
          highestLevelLabel = 'Level ' + highestLevelNum;
        }
        return;
      }
      const str = String(levelInput).trim();
      const match = str.match(/^Level\s+(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num >= highestLevelNum) {
          highestLevelNum = num;
          highestLevelLabel = 'Level ' + highestLevelNum;
        }
      } else {
        highestLevelLabel = str;
      }
    }

    function getHighestLevelLabel() {
      if (typeof cfg.getHighestLevel === 'function') {
        const val = cfg.getHighestLevel();
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return String(val).trim();
        }
      }
      return highestLevelLabel;
    }

    function getLabMode() {
      if (typeof cfg.getMode === 'function') {
        const val = cfg.getMode();
        if (val === 'desktop' || val === 'mobile' || val === 'standard') {
          return val;
        }
      }
      return labMode;
    }

    function hasStoredCompleteFlag() {
      try {
        return window.localStorage.getItem(completeStorageKey) === 'true';
      } catch (e) {
        return false;
      }
    }

    function persistCompleteFlag() {
      try {
        window.localStorage.setItem(completeStorageKey, 'true');
      } catch (e) {
        // Ignore storage restrictions in private browsing or embedded contexts
      }
    }

    function normalizeScore(opts) {
      if (opts && typeof opts.scorePercent === 'number' && Number.isFinite(opts.scorePercent)) {
        return Math.max(0, Math.min(100, Math.round(opts.scorePercent * 10) / 10));
      }
      if (
        opts &&
        typeof opts.earned === 'number' &&
        typeof opts.maxPoints === 'number' &&
        Number.isFinite(opts.earned) &&
        Number.isFinite(opts.maxPoints) &&
        opts.maxPoints > 0
      ) {
        return Math.max(
          0,
          Math.min(100, Math.round((opts.earned / opts.maxPoints) * 1000) / 10)
        );
      }
      return 100;
    }

    function buildBaseDimensions(certOverride) {
      const downloaded =
        typeof certOverride === 'boolean' ? certOverride : certificateDownloaded;
      return {
        course_name: courseName,
        lab_name: labName,
        lab_highest_level: getHighestLevelLabel(),
        lab_mode: getLabMode(),
        lab_certificate_downloaded: downloaded ? 'yes' : 'no'
      };
    }

    function sendEvent(eventName, params) {
      if (!window.__ga4Enabled || typeof window.gtag !== 'function') return false;
      try {
        window.gtag('event', eventName, params);
        return true;
      } catch (e) {
        return false;
      }
    }

    const tracker = {
      courseName,
      labName,
      completeStorageKey,

      setMode(mode) {
        if (mode === 'desktop' || mode === 'mobile' || mode === 'standard') {
          labMode = mode;
        }
      },

      seedMilestone(milestoneKey, levelInput) {
        sentMilestones.add(String(milestoneKey));
        updateHighestLevel(levelInput);
      },

      updateHighestLevel,
      getActiveElapsedSeconds,

      // Fire ONCE per newly completed milestone (5 dimensions ONLY; no lab_score or time_spent)
      progress(milestoneKey, levelInput) {
        const key = String(milestoneKey);
        if (sentMilestones.has(key)) return false;
        sentMilestones.add(key);
        updateHighestLevel(levelInput !== undefined ? levelInput : milestoneKey);
        return sendEvent('lab_progress', buildBaseDimensions());
      },

      // Fire ONCE when the student completes the entire lab (guarded by session + localStorage)
      complete(opts) {
        const o = opts || {};
        if (o.levelLabel !== undefined) updateHighestLevel(o.levelLabel);
        else if (o.levelNumber !== undefined) updateHighestLevel(o.levelNumber);

        if (completeSentInSession || hasStoredCompleteFlag()) return false;

        const timeSpent =
          typeof o.timeSpentSeconds === 'number' && Number.isFinite(o.timeSpentSeconds)
            ? Math.max(0, Math.round(o.timeSpentSeconds))
            : getActiveElapsedSeconds();

        const sent = sendEvent('lab_complete', {
          ...buildBaseDimensions(),
          lab_score: normalizeScore(o),
          time_spent: timeSpent
        });

        if (sent) {
          completeSentInSession = true;
          persistCompleteFlag();
        }
        return sent;
      },

      // Fire when the student downloads/prints/generates their certificate (5 dimensions ONLY; no metrics)
      certificateDownload(opts) {
        const o = opts || {};
        if (o.levelLabel !== undefined) updateHighestLevel(o.levelLabel);
        else if (o.levelNumber !== undefined) updateHighestLevel(o.levelNumber);

        certificateDownloaded = true;
        return sendEvent('certificate_download', buildBaseDimensions(true));
      }
    };

    window.__labGa4Trackers = window.__labGa4Trackers || [];
    window.__labGa4Trackers.push(tracker);
    return tracker;
  };

  if (isLocalPreview) {
    return;
  }

  // Track helpful educator insights: student game launches, CBIS lab launches, and course tabs
  document.addEventListener('DOMContentLoaded', () => {
    // Detect direct visits to individual Unity student game pages
    const pathMatch = decodeURIComponent(window.location.pathname).match(/\/games\/([^/]+)\//i);
    if (pathMatch) {
      window.gtag('event', 'student_game_view', {
        game_name: pathMatch[1],
        page_path: window.location.pathname
      });
    }

    // Track clicks on student game links and interactive CS/CBIS labs
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href]');
      if (!link) return;

      const href = link.getAttribute('href') || '';
      const label = (link.textContent || '').replace(/\s+/g, ' ').trim();

      if (href.includes('/games/')) {
        window.gtag('event', 'student_game_click', {
          game_label: label,
          game_url: href
        });
      } else if (
        href.includes('atan2_explorer.html') ||
        href.includes('uptime-zero.html') ||
        href.includes('sausage_pizza_subnetting_lab.html') ||
        href.includes('network_ports_switch_lab.html') ||
        href.includes('qam_communications_simulator.html') ||
        href.includes('qam_sync_transmission_simulator.html') ||
        href.includes('qam_phase_shift_audio_demo.html') ||
        href.includes('qam_waveform_mapper.html') ||
        href.includes('physical_hardware_security_lab.html') ||
        href.includes('cbis13_rad_api_lab.html') ||
        href.includes('cbis13_agile_pivot_simulator.html') ||
        href.includes('cbis13_blockchain_smart_contracts_lab.html') ||
        href.includes('cbis13_competitive_advantage_simulator.html') ||
        href.includes('cbis13_ai_strategy_simulator.html') ||
        href.includes('cbis13_ar_vision_picking_lab.html') ||
        href.includes('cbis14_osint_high_desert_link.html') ||
        href.includes('cbis14_silent_echo_lab.html') ||
        href.includes('cbis14_xor_visualizer.html') ||
        href.includes('cbis14_logic_gate_simulator.html') ||
        href.includes('cbis14_cia_triad_balancer.html') ||
        href.includes('aztec-map-app.html') ||
        href.includes('static_electricity_simulator.html') ||
        href.includes('cvc_word_lab.html') ||
        href.includes('bcc-cbis15-ch18-helpdesk') ||
        href.includes('mis-ch5-packet-sim') ||
        href.includes('hosted.app') ||
        href.includes('web.app') ||
        href.includes('ai.studio')
      ) {
        window.gtag('event', 'interactive_lab_click', {
          lab_label: label,
          lab_url: href
        });
      }
    });

    // Track CBIS scrollytelling CRT monitor channel jumps
    document.querySelectorAll('.crt-channel-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.gtag('event', 'cbis_course_select', {
          course_name: (btn.textContent || '').trim()
        });
      });
    });
  });
})();
