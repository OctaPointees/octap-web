import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { rankMemberHits } from '../src/app/members/domain/search.ts';

const m = (displayName: string | null, email: string | null = null) => ({
  displayName,
  email,
});

describe('member search ranking in the top bar', () => {
  it('puts members whose name matches before those matched only by email', () => {
    const members = [
      m('Pham Minh Tuan', 'tuan.pm@gmail.com'),
      m('Vo Thanh Lam', 'lam@gmail.com'),
      m('Dinh Thi Mai', null),
      m('Nguyen Thi Mai', 'mai.nguyen@gmail.com'),
    ];
    assert.deepEqual(
      rankMemberHits(members, 'mai').map((x) => x.displayName),
      ['Dinh Thi Mai', 'Nguyen Thi Mai', 'Pham Minh Tuan', 'Vo Thanh Lam'],
    );
  });

  it('ranks a name word that starts with the query above one that only contains it', () => {
    const members = [m('Thomas Hai'), m('Hai Nguyen'), m('Shaina')];
    assert.deepEqual(
      rankMemberHits(members, 'hai').map((x) => x.displayName),
      ['Thomas Hai', 'Hai Nguyen', 'Shaina'],
    );
  });

  it('ignores case and Vietnamese accents', () => {
    const members = [m('Ngoc Anh', 'mai@x.vn'), m('Trần Thị Mai')];
    assert.deepEqual(
      rankMemberHits(members, 'MAI').map((x) => x.displayName),
      ['Trần Thị Mai', 'Ngoc Anh'],
    );
    assert.equal(rankMemberHits([m('Đặng Văn Khoa')], 'dang')[0].displayName, 'Đặng Văn Khoa');
  });

  it('puts an email that starts with the query before an email that only contains it', () => {
    const members = [m(null, 'lan@mai-coffee.vn'), m(null, 'maivo@gmail.com')];
    assert.deepEqual(
      rankMemberHits(members, 'mai').map((x) => x.email),
      ['maivo@gmail.com', 'lan@mai-coffee.vn'],
    );
  });

  it("keeps Core's order within a rank, and keeps everyone", () => {
    const members = [m('B Mai'), m('A Mai'), m(null, null)];
    assert.deepEqual(
      rankMemberHits(members, 'mai').map((x) => x.displayName),
      ['B Mai', 'A Mai', null],
    );
  });
});
