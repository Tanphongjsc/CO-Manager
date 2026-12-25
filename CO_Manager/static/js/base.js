/* Hộp hỏi xác nhận và thông báo theo giao diện phần mềm, thay cho confirm()/alert() của trình duyệt */
(() => {
    // Trả về Promise<boolean>. <dialog> tự khóa trang phía sau, giữ focus và đóng bằng Esc (coi như "Không")
    window.coConfirm = message => new Promise(resolve => {
        const del = /muốn xóa/i.test(message);
        const dialog = document.body.appendChild(document.createElement('dialog'));
        dialog.className = del ? 'co-dialog co-dialog-danger' : 'co-dialog';
        dialog.setAttribute('aria-labelledby', 'coDialogTitle');
        // Với thao tác xóa, nút được chọn sẵn là "Không" để Enter không xóa nhầm
        dialog.innerHTML = `
            <div class="co-icon"><i class="fas ${del ? 'fa-trash-alt' : 'fa-question'}" aria-hidden="true"></i></div>
            <div><h3 id="coDialogTitle">${del ? 'Xác nhận xóa' : 'Xác nhận'}</h3><p></p></div>
            <form method="dialog">
                <button class="btn btn-secondary" ${del ? 'autofocus' : ''}>Không</button>
                <button class="btn ${del ? 'btn-danger' : 'btn-primary'}" value="ok" ${del ? '' : 'autofocus'}>${del ? 'Xóa' : 'Đồng ý'}</button>
            </form>`;
        dialog.querySelector('p').textContent = message;
        dialog.addEventListener('close', () => { dialog.remove(); resolve(dialog.returnValue === 'ok'); });
        // Không để cú bấm và phím trong hộp lọt ra các trình xử lý "bấm ra ngoài thì đóng" của trang
        ['click', 'keydown'].forEach(t => dialog.addEventListener(t, e => e.stopPropagation()));
        dialog.showModal();
    });

    // Nhiều trang tải lại ngay sau khi báo, nên thông báo đang hiện được giữ qua lần tải kế tiếp
    const KEY = 'coToasts';
    const saved = () => JSON.parse(sessionStorage.getItem(KEY) || '[]').filter(x => Date.now() - x[1] < 15000);
    const keep = list => sessionStorage.setItem(KEY, JSON.stringify(list));
    const forget = text => keep(saved().filter(x => x[0] !== text));
    const ICONS = { success: 'fa-check-circle', warning: 'fa-exclamation-triangle', error: 'fa-times-circle' };

    const toast = text => {
        const box = document.querySelector('.co-toasts') || document.body.appendChild(document.createElement('div'));
        box.className = 'co-toasts';
        [...box.children].forEach(el => { if (el.dataset.text === text) el.remove(); });
        const type = /lỗi|không thể|thất bại|không tìm thấy/i.test(text) ? 'error' : /thành công/i.test(text) ? 'success' : 'warning';
        const el = box.appendChild(document.createElement('div'));
        el.className = `co-toast co-toast-${type}`;
        el.dataset.text = text;
        el.setAttribute('role', type === 'success' ? 'status' : 'alert');
        el.innerHTML = `<i class="fas ${ICONS[type]}" aria-hidden="true"></i><span></span><button type="button" aria-label="Đóng">&times;</button>`;
        el.querySelector('span').textContent = text;
        const close = () => { el.remove(); forget(text); };
        el.querySelector('button').addEventListener('click', close);
        el.addEventListener('click', e => e.stopPropagation());
        // Báo lỗi giữ tới khi bấm đóng để không bị bỏ lỡ; loại khác tự ẩn
        if (type !== 'error') setTimeout(close, type === 'success' ? 4000 : 8000);
    };

    window.alert = message => {
        const text = String(message);
        keep([...saved().filter(x => x[0] !== text), [text, Date.now()]]);
        toast(text);
    };
    saved().forEach(x => toast(x[0]));
})();

document.addEventListener('DOMContentLoaded', function() {
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.sidebar-nav a');

    navLinks.forEach(link => {
        const href = link.getAttribute('href');
        // Trang con (chi tiết, tạo mới) vẫn sáng mục cha; "/" thì phải khớp tuyệt đối
        const isHome = ['portal', 'dashboard'].includes(link.dataset.module);
        if (href === currentPath || (!isHome && currentPath.startsWith(href))) {
            link.classList.add('active');
            link.setAttribute('aria-current', 'page');
        }
        // Tên mục hiện khi rê chuột lúc sidebar thu gọn
        link.title = link.textContent.trim();
    });

    // Ngăn kéo menu trên tablet/mobile
    const navToggle = document.getElementById('navToggle');
    const setNavOpen = open => {
        document.documentElement.classList.toggle('nav-open', open);
        navToggle.setAttribute('aria-expanded', open);
    };
    navToggle.addEventListener('click', () => setNavOpen(true));
    document.getElementById('navBackdrop').addEventListener('click', () => setNavOpen(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setNavOpen(false); });

    // Dấu × đóng hộp thoại là <span>: cho phép dùng bằng bàn phím
    document.querySelectorAll('.close, .close-export').forEach(el => {
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.setAttribute('aria-label', 'Đóng');
        el.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); }
        });
    });

    // Tên của nút icon trong bảng. Là thẻ nổi riêng vì khung bảng cuộn sẽ cắt mất tooltip làm bằng CSS
    const tip = document.body.appendChild(document.createElement('div'));
    tip.className = 'tip';
    const hideTip = () => tip.classList.remove('show');
    const showTip = e => {
        const btn = e.target.closest && e.target.closest('td :is(.btn-sm, .btn-edit, .btn-delete, .view-link):not(.choose-vt-btn, .select-vattu-btn)');
        if (!btn) return hideTip();
        if (btn.title) { btn.setAttribute('aria-label', btn.title); btn.removeAttribute('title'); }
        const name = btn.getAttribute('aria-label') || btn.textContent.trim() || 'Xóa';
        // Sau khi bấm: tên đổi (Sửa -> Lưu) thì hiện tên mới, không đổi thì ẩn để khỏi đè lên hộp thoại
        if (e.type === 'click' && name === tip.textContent) return hideTip();
        const r = btn.getBoundingClientRect();
        tip.textContent = name;
        tip.style.left = r.left + r.width / 2 + 'px';
        tip.style.top = r.top + 'px';
        tip.classList.add('show');
    };
    ['mouseover', 'focusin', 'click'].forEach(t => document.addEventListener(t, showTip));
    document.addEventListener('scroll', hideTip, true);
});
