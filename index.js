panel.plugin('polbeo/kirby-indieconnector-remote-status', {
  components: {
    'k-remote-webmentions-view': {
      data() {
        const now = new Date();
        return {
          data: null,
          sources: [],
          selectedSourceId: null,
          selectedYear: now.getFullYear(),
          selectedMonth: now.getMonth() + 1,
          loading: false,
        };
      },
      mounted() {
        this.loadSources();
      },
      methods: {
        periods() {
          const periods = [];
          const cursor = new Date();
          cursor.setDate(1);
          for (let index = 0; index < 24; index += 1) {
            const year = cursor.getFullYear();
            const month = cursor.getMonth() + 1;
            periods.push({
              value: `${year}-${month}`,
              label: cursor.toLocaleDateString(document.documentElement.lang || 'de', {
                month: 'long',
                year: 'numeric',
              }),
            });
            cursor.setMonth(cursor.getMonth() - 1);
          }
          return periods;
        },
        async loadSources() {
          try {
            this.sources = await this.$panel.api.get('indieconnector-remote-status/sources');
            this.selectedSourceId = this.sources[0]?.id ?? null;
            await this.load();
          } catch (_) {
            this.$panel.notification.error(this.$t('polbeo.indie.remote.unavailable'));
          }
        },
        async load() {
          if (!this.selectedSourceId) return;
          this.loading = true;
          try {
            this.data = await this.$panel.api.get(
              `indieconnector-remote-status/${this.selectedSourceId}/status?year=${this.selectedYear}&month=${this.selectedMonth}`,
            );
          } catch (_) {
            this.data = null;
            this.$panel.notification.error(this.$t('polbeo.indie.remote.unavailable'));
          } finally {
            this.loading = false;
          }
        },
        async selectPeriod(event) {
          const [year, month] = event.target.value.split('-').map(Number);
          this.selectedYear = year;
          this.selectedMonth = month;
          await this.load();
        },
        table(h, title, rows, columns) {
          return h('div', [
            h('k-headline', { props: { tag: 'h2' } }, [title]),
            h('k-table', { props: { columns, rows, empty: 'No entries found.' } }),
          ]);
        },
      },
      render(h) {
        const data = this.data?.data;
        const text = (key) => this.$t(`polbeo.indie.remote.${key}`);
        const refresh = h('button', {
          attrs: { type: 'button', disabled: this.loading },
          on: { click: this.load },
        }, [text('refresh')]);
        const sourceSelect = h('select', {
          domProps: { value: this.selectedSourceId },
          on: { change: async (event) => { this.selectedSourceId = event.target.value; await this.load(); } },
        }, this.sources.map((source) => h('option', { domProps: { value: source.id } }, [source.label])));
        const periodSelect = h('select', {
          attrs: { 'aria-label': 'Month' },
          domProps: { value: `${this.selectedYear}-${this.selectedMonth}` },
          on: { change: this.selectPeriod },
        }, this.periods().map((period) => h('option', { domProps: { value: period.value } }, [period.label])));

        if (!data) {
          return h('k-panel-inside', [h('div', [
            h('k-headline', { props: { tag: 'h1' } }, [text('title')]),
            sourceSelect,
            periodSelect,
            refresh,
          ])]);
        }

        const summary = Object.entries(data.summary).map(([label, value]) => ({ label, value }));
        return h('k-panel-inside', [h('div', [
          h('k-headline', { props: { tag: 'h1' } }, [text('title')]),
          sourceSelect,
          periodSelect,
          refresh,
          h('p', [`Queue: ${data.itemsInQueue}`]),
          this.table(h, 'Summary', summary, { label: { label: 'Type', type: 'text' }, value: { label: 'Count', type: 'text' } }),
          this.table(h, 'Target pages', data.targets, { title: { label: 'Page', type: 'text' }, sum: { label: 'Count', type: 'text' } }),
          this.table(h, 'Sources', data.sources, { sourceType: { label: 'Source', type: 'text' }, sum: { label: 'Count', type: 'text' } }),
          this.table(h, 'Authors', data.authors, { author: { label: 'Author', type: 'text' }, sourceType: { label: 'Source', type: 'text' }, likes: { label: 'Likes', type: 'text' }, replies: { label: 'Replies', type: 'text' } }),
          this.table(h, 'Sent webmentions', data.sent.map((item) => ({ page: item.page?.title || '—', entries: item.entries?.length || 0 })), { page: { label: 'Page', type: 'text' }, entries: { label: 'Count', type: 'text' } }),
        ])]);
      },
    },
  },
});
