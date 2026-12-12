// Habit Tracker 0.7.7 Beta 2.1 — start after all classic scripts have loaded.
apply();render();bindNavDrag();bindCloudPullRefresh();if(firstVisit())startOnboarding(false);else runLaunchAnimation();if('serviceWorker'in navigator&&window.isSecureContext&&/^https?:$/.test(location.protocol)){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update().catch(err=>{if(!r.active&&!navigator.serviceWorker.controller)throw err})).catch(()=>{if(!navigator.serviceWorker.controller)$('#notice').textContent=t('Офлайн-режим недоступний.')})}
if(cloudEnabled)cloudCheck();
