// Simple calendar app: Month and Week views, events with localStorage persistence
(function(){
    "use strict";

    /** Utilities **/
    const DAY_MS = 24*60*60*1000;
    const fmtKey = (d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const parseKey = (key)=>{ const [y,m,da] = key.split('-').map(Number); return new Date(y, m-1, da); };
    const startOfWeek = (date)=>{
        const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const day = d.getDay(); // 0 Sun .. 6 Sat
        d.setDate(d.getDate()-day);
        return d;
    };
    const daysInMonth = (y,m)=> new Date(y, m+1, 0).getDate(); // handles leap years

    /** State **/
    const state = {
        anchorDate: new Date(), // what month/week is shown
        view: 'month', // 'month' | 'week'
        events: {}
    };

    /** DOM refs **/
    const titleEl = document.getElementById('title');
    const calEl = document.getElementById('calendar');
    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    const btnToday = document.getElementById('btn-today');
    const viewMonth = document.getElementById('view-month');
    const viewWeek = document.getElementById('view-week');
    const dlg = document.getElementById('event-dialog');
    const form = document.getElementById('event-form');
    const inputDate = document.getElementById('event-date');
    const inputName = document.getElementById('event-name');
    const inputDetails = document.getElementById('event-details');
    const inputColor = document.getElementById('event-color');
    const cancelBtn = document.getElementById('cancel-event');
    const colorOptions = document.querySelectorAll('.color-option');

    /** Event handlers **/
    btnPrev.addEventListener('click', ()=>{ changeRange(-1); });
    btnNext.addEventListener('click', ()=>{ changeRange(1); });
    btnToday.addEventListener('click', ()=>{ state.anchorDate = new Date(); render(); });
    viewMonth.addEventListener('click', ()=>{ state.view='month'; render(); });
    viewWeek.addEventListener('click', ()=>{ state.view='week'; render(); });

    // Ensure cancel never triggers validation
    cancelBtn.addEventListener('click', ()=>{ dlg.close(); });

    // Color picker functionality
    colorOptions.forEach(option => {
        option.addEventListener('click', ()=>{
            // Remove selected class from all options
            colorOptions.forEach(opt => opt.classList.remove('selected'));
            // Add selected class to clicked option
            option.classList.add('selected');
            // Update hidden color input
            inputColor.value = option.dataset.color;
        });
    });

    form.addEventListener('submit', (e)=>{
        e.preventDefault();
        // Only validate on Save (submit)
        const date = inputDate.value;
        const name = inputName.value.trim();
        const details = inputDetails.value.trim();
        const color = inputColor.value;
        if(!name){ inputName.focus(); return; }
        if(!state.events[date]) state.events[date] = [];
        state.events[date].push({ name, details, color });
        dlg.close();
        render();
    });

    function changeRange(delta){
        const d = state.anchorDate;
        if(state.view==='month'){
            state.anchorDate = new Date(d.getFullYear(), d.getMonth()+delta, 1);
        }else{
            state.anchorDate = new Date(d.getFullYear(), d.getMonth(), d.getDate()+7*delta);
        }
        render();
    }

    /** Rendering **/
    function render(){
        // header title
        const d = state.anchorDate;
        const monthName = d.toLocaleString(undefined,{month:'long'});
        if(state.view==='month'){
            titleEl.textContent = `${monthName} ${d.getFullYear()}`;
            viewMonth.classList.add('active');
            viewWeek.classList.remove('active');
            renderMonth();
        }else{
            const start = startOfWeek(d);
            const end = new Date(start.getFullYear(), start.getMonth(), start.getDate()+6);
            const range = `${start.toLocaleDateString()} – ${end.toLocaleDateString()}`;
            titleEl.textContent = `Week of ${range}`;
            viewWeek.classList.add('active');
            viewMonth.classList.remove('active');
            renderWeek();
        }
    }

    function renderDow(){
        const dow = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
        const wrap = document.createElement('div');
        wrap.className='dow';
        dow.forEach(d=>{ const el=document.createElement('div'); el.textContent=d; wrap.appendChild(el); });
        return wrap;
    }

    function renderMonth(){
        calEl.innerHTML='';
        calEl.appendChild(renderDow());
        const grid = document.createElement('div');
        grid.className='month-grid';

        const todayKey = fmtKey(new Date());

        const year = state.anchorDate.getFullYear();
        const month = state.anchorDate.getMonth();
        const firstOfMonth = new Date(year, month, 1);
        const firstWeekday = firstOfMonth.getDay();
        const totalDays = daysInMonth(year, month);

        const numCells = Math.ceil((firstWeekday + totalDays)/7)*7;
        const startDate = new Date(year, month, 1-firstWeekday);

        for(let i=0;i<numCells;i++){
            const date = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()+i);
            const key = fmtKey(date);
            const inMonth = date.getMonth()===month;

            const cell = document.createElement('div');
            cell.className = 'cell'+(inMonth?'':' out-month')+(key===todayKey?' today':'');

            const head = document.createElement('header');
            const num = document.createElement('div'); num.className='date-num'; num.textContent=String(date.getDate());
            const add = document.createElement('button'); add.className='add-btn'; add.title='Add event'; add.innerText='+';
            add.addEventListener('click', (ev)=>{ ev.stopPropagation(); openDialogFor(date); });
            head.appendChild(num); head.appendChild(add);
            cell.appendChild(head);

            const evWrap = document.createElement('div'); evWrap.className='events';
            (state.events[key]||[]).forEach(ev=>{
                const pill = document.createElement('div'); pill.className='event-pill';
                pill.style.backgroundColor = ev.color || '#606c38';
                pill.style.borderColor = ev.color || '#606c38';
                pill.textContent = ev.details ? `${ev.name} — ${ev.details}` : ev.name;
                evWrap.appendChild(pill);
            });
            cell.appendChild(evWrap);

            cell.addEventListener('dblclick', ()=>openDialogFor(date));
            grid.appendChild(cell);
        }

        calEl.appendChild(grid);
    }

    function renderWeek(){
        calEl.innerHTML='';
        const grid = document.createElement('div');
        grid.className='week-grid';

        // time column (0-23 in 30-min slots grouped by hour display)
        const timeCol = document.createElement('div'); timeCol.className='time-col';
        for(let h=0;h<12;h++){
            const slot = document.createElement('div'); slot.className='time-slot'; slot.textContent = `${String(h*2).padStart(2,'0')}:00`;
            timeCol.appendChild(slot);
        }
        grid.appendChild(timeCol);

        const start = startOfWeek(state.anchorDate);
        const todayKey = fmtKey(new Date());
        for(let i=0;i<7;i++){
            const date = new Date(start.getFullYear(), start.getMonth(), start.getDate()+i);
            const key = fmtKey(date);
            const col = document.createElement('div');
            col.className='week-cell'+(key===todayKey?' today':'');

            const header = document.createElement('div'); header.style.display='flex'; header.style.justifyContent='space-between'; header.style.alignItems='center';
            const label = document.createElement('div'); label.className='date-num'; label.textContent = `${date.toLocaleString(undefined,{weekday:'short'})} ${date.getDate()}`;
            const add = document.createElement('button'); add.className='add-btn'; add.title='Add event'; add.innerText='+';
            add.addEventListener('click', (ev)=>{ ev.stopPropagation(); openDialogFor(date); });
            header.appendChild(label); header.appendChild(add);
            col.appendChild(header);

            const evWrap = document.createElement('div'); evWrap.className='events';
            (state.events[key]||[]).forEach(ev=>{
                const pill = document.createElement('div'); pill.className='event-pill';
                pill.style.backgroundColor = ev.color || '#606c38';
                pill.style.borderColor = ev.color || '#606c38';
                pill.textContent = ev.details ? `${ev.name} — ${ev.details}` : ev.name;
                evWrap.appendChild(pill);
            });
            col.appendChild(evWrap);

            col.addEventListener('dblclick', ()=>openDialogFor(date));
            grid.appendChild(col);
        }

        calEl.appendChild(grid);
    }

    function openDialogFor(date){
        inputDate.value = fmtKey(date);
        inputName.value = '';
        inputDetails.value = '';
        inputColor.value = '#606c38';
        
        // Reset color picker selection
        colorOptions.forEach(opt => opt.classList.remove('selected'));
        colorOptions[0].classList.add('selected'); // Select first color by default
        
        dlg.showModal();
        inputName.focus();
    }

    // initial
    render();
})();


